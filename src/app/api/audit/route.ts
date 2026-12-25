import { NextResponse } from "next/server";
import { fetchPage, probeExists } from "@/lib/fetchPage";
import { runChecks } from "@/lib/checks";
import { scoreAll } from "@/lib/scoring";
import { metaContent, titleText } from "@/lib/html";
import type { AuditError, AuditResult, Status } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/audit  { "url": "https://example.com" }
 * Fetches the page server-side (SSRF-guarded), runs ~30 Performance /
 * Accessibility / SEO checks against the HTML + headers, and returns a
 * scored report. See src/lib/scoring.ts for the scoring model.
 */
export async function POST(request: Request): Promise<NextResponse<AuditResult | AuditError>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send JSON like { \"url\": \"https://example.com\" }." }, { status: 400 });
  }
  const raw = (body as { url?: unknown })?.url;
  if (typeof raw !== "string" || !raw.trim()) {
    return NextResponse.json({ error: "Please provide a URL to audit." }, { status: 400 });
  }
  const withProtocol = /^https?:\/\//i.test(raw.trim()) ? raw.trim() : `https://${raw.trim()}`;

  try {
    const page = await fetchPage(withProtocol);
    if (page.statusCode >= 400) {
      return NextResponse.json(
        { error: `${new URL(page.finalUrl).hostname} returned HTTP ${page.statusCode}. Check the URL and try again.` },
        { status: 422 },
      );
    }
    const origin = new URL(page.finalUrl).origin;
    const [robotsTxt, sitemapXml] = await Promise.all([
      probeExists(origin, "/robots.txt"),
      probeExists(origin, "/sitemap.xml"),
    ]);

    const checks = runChecks({ page, robotsTxt, sitemapXml });
    const counts: Record<Status, number> = { pass: 0, warn: 0, fail: 0 };
    for (const c of checks) counts[c.status]++;

    const result: AuditResult = {
      url: withProtocol,
      finalUrl: page.finalUrl,
      fetchedAt: new Date().toISOString(),
      statusCode: page.statusCode,
      timing: { ttfbMs: page.ttfbMs, totalMs: page.totalMs, redirects: page.redirects },
      htmlBytes: page.htmlBytes,
      scores: scoreAll(checks),
      counts,
      meta: { title: titleText(page.html), description: metaContent(page.html, "description") },
      checks,
    };
    return NextResponse.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Audit failed unexpectedly.";
    return NextResponse.json({ error: message }, { status: 422 });
  }
}
