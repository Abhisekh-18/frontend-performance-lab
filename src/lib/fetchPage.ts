import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

export interface FetchedPage {
  finalUrl: string;
  statusCode: number;
  headers: Headers;
  html: string;
  htmlBytes: number;
  ttfbMs: number;
  totalMs: number;
  redirects: number;
}

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB of HTML is plenty for an audit
const TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;

/** True for loopback / private / link-local / reserved addresses. */
export function isPrivateIp(ip: string): boolean {
  if (ip.includes(":")) {
    const lower = ip.toLowerCase();
    return (
      lower === "::1" ||
      lower.startsWith("fe80:") ||
      lower.startsWith("fc") ||
      lower.startsWith("fd") ||
      lower.startsWith("::ffff:127.") ||
      lower.startsWith("::ffff:10.") ||
      lower.startsWith("::ffff:192.168.")
    );
  }
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some(Number.isNaN)) return true;
  const [a, b] = parts;
  return (
    a === 0 || a === 10 || a === 127 ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 169 && b === 254) ||
    (a === 100 && b >= 64 && b <= 127) ||
    a >= 224
  );
}

/** Validate a user-supplied URL and refuse anything that could hit internal
 *  infrastructure (SSRF guard). Resolves DNS and checks every answer. */
export async function assertPublicUrl(raw: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    throw new Error("That doesn't look like a valid URL. Try https://example.com");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http:// and https:// URLs can be audited.");
  }
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
    throw new Error("Local and internal addresses can't be audited.");
  }
  if (isIP(host)) {
    if (isPrivateIp(host)) throw new Error("Private IP addresses can't be audited.");
    return url;
  }
  let addresses: { address: string }[];
  try {
    addresses = await lookup(host, { all: true });
  } catch {
    throw new Error(`Could not resolve ${host}. Check the domain and try again.`);
  }
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
    throw new Error("That host resolves to a private address and can't be audited.");
  }
  return url;
}

async function readLimited(res: Response): Promise<{ text: string; bytes: number }> {
  if (!res.body) {
    const text = await res.text();
    return { text: text.slice(0, MAX_BYTES), bytes: new TextEncoder().encode(text).length };
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes <= MAX_BYTES) chunks.push(value);
    if (bytes > MAX_BYTES * 2) {
      await reader.cancel().catch(() => undefined);
      break;
    }
  }
  const merged = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
  let offset = 0;
  for (const c of chunks) { merged.set(c, offset); offset += c.length; }
  return { text: new TextDecoder("utf-8", { fatal: false }).decode(merged), bytes };
}

/** Fetch a page, following redirects manually so every hop is re-validated. */
export async function fetchPage(rawUrl: string): Promise<FetchedPage> {
  let url = await assertPublicUrl(rawUrl);
  const started = performance.now();
  let ttfbMs = 0;
  let redirects = 0;

  for (;;) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    let res: Response;
    try {
      const hopStart = performance.now();
      res = await fetch(url, {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": "FrontendPerformanceLab/1.0 (+https://github.com/Abhisekh-18)",
          accept: "text/html,application/xhtml+xml",
          "accept-encoding": "gzip, deflate, br",
        },
      });
      ttfbMs = Math.round(performance.now() - hopStart);
    } catch (err) {
      clearTimeout(timer);
      if (err instanceof Error && err.name === "AbortError") {
        throw new Error(`Timed out after ${TIMEOUT_MS / 1000}s waiting for ${url.hostname}.`);
      }
      throw new Error(`Could not fetch ${url.hostname}. It may be down or blocking bots.`);
    }

    if ([301, 302, 303, 307, 308].includes(res.status)) {
      clearTimeout(timer);
      const location = res.headers.get("location");
      if (!location) throw new Error(`Redirect from ${url.hostname} had no destination.`);
      if (++redirects > MAX_REDIRECTS) throw new Error("Too many redirects (more than 5).");
      url = await assertPublicUrl(new URL(location, url).toString());
      continue;
    }

    try {
      const { text, bytes } = await readLimited(res);
      return {
        finalUrl: url.toString(),
        statusCode: res.status,
        headers: res.headers,
        html: text,
        htmlBytes: bytes,
        ttfbMs,
        totalMs: Math.round(performance.now() - started),
        redirects,
      };
    } finally {
      clearTimeout(timer);
    }
  }
}

/** Best-effort existence probe for /robots.txt and /sitemap.xml. */
export async function probeExists(origin: string, path: string): Promise<boolean> {
  try {
    const url = await assertPublicUrl(new URL(path, origin).toString());
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4_000);
    try {
      const res = await fetch(url, { method: "GET", redirect: "follow", signal: controller.signal });
      await res.body?.cancel().catch(() => undefined);
      return res.ok;
    } finally {
      clearTimeout(timer);
    }
  } catch {
    return false;
  }
}
