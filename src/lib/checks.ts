import type { Check, Status } from "./types";
import type { FetchedPage } from "./fetchPage";
import { attr, findElements, findTags, hasAttr, headSection, headings, linkHref, metaContent, stripTags, titleText } from "./html";

export interface PageContext {
  page: FetchedPage;
  robotsTxt: boolean;
  sitemapXml: boolean;
}

function check(
  id: string, category: Check["category"], title: string, status: Status,
  weight: Check["weight"], detail: string, fix: string,
): Check {
  return { id, category, title, status, weight, detail, fix };
}

const kb = (bytes: number) => `${Math.max(1, Math.round(bytes / 1024))} KB`;

export function runChecks({ page, robotsTxt, sitemapXml }: PageContext): Check[] {
  const { html, headers } = page;
  const head = headSection(html);
  const url = new URL(page.finalUrl);
  const checks: Check[] = [];

  /* ------------------------------ Performance ------------------------------ */
  const ttfb = page.ttfbMs;
  checks.push(check("ttfb", "performance", "Server response time (TTFB)",
    ttfb < 200 ? "pass" : ttfb < 600 ? "warn" : "fail", 3,
    `First byte arrived in ${ttfb} ms (total fetch ${page.totalMs} ms, ${page.redirects} redirect${page.redirects === 1 ? "" : "s"}).`,
    ttfb < 200 ? "Fast first byte — keep server work and redirects lean to stay here."
      : "Cut server work before first byte: cache HTML at the CDN, avoid redirect chains, and move slow data fetching behind streaming/Suspense."));

  checks.push(check("html-size", "performance", "HTML document size",
    page.htmlBytes < 100_000 ? "pass" : page.htmlBytes < 300_000 ? "warn" : "fail", 2,
    `HTML is ${kb(page.htmlBytes)} before compression.`,
    page.htmlBytes < 100_000 ? "Lean document — the browser can parse and paint quickly."
      : "Trim inline JSON/state, lazy-load below-the-fold sections, and move big inline scripts/styles into cached files."));

  const encoding = headers.get("content-encoding");
  checks.push(check("compression", "performance", "Text compression",
    encoding ? "pass" : "fail", 2,
    encoding ? `Served with ${encoding} compression.` : "No content-encoding header — HTML is sent uncompressed.",
    encoding ? "Compression is on; Brotli usually beats gzip for text."
      : "Enable Brotli or gzip on your host/CDN — text typically shrinks 70–85%."));

  const cache = headers.get("cache-control") ?? "";
  checks.push(check("cache-headers", "performance", "Cache headers",
    /max-age=\d{3,}|s-maxage|immutable/i.test(cache) ? "pass" : cache ? "warn" : "fail", 1,
    cache ? `Cache-Control: ${cache}` : "No Cache-Control header on the HTML response.",
    cache ? "Repeat visits can reuse cached responses; static assets should be immutable with hashed filenames."
      : "Add Cache-Control for HTML (short) and long-lived immutable caching for hashed static assets."));

  const scripts = findTags(html, "script").filter((t) => attr(t, "src"));
  const styles = findTags(html, "link").filter((t) => (attr(t, "rel") ?? "").toLowerCase() === "stylesheet");
  const images = findTags(html, "img");
  checks.push(check("resource-count", "performance", "Script & style count",
    scripts.length + styles.length <= 15 ? "pass" : scripts.length + styles.length <= 35 ? "warn" : "fail", 2,
    `${scripts.length} external scripts and ${styles.length} stylesheets referenced.`,
    scripts.length + styles.length <= 15 ? "Reasonable request count — fewer requests, faster first paint."
      : "Bundle/code-split, drop unused libraries, and defer non-critical third-party scripts."));

  const blockingScripts = findTags(head, "script").filter(
    (t) => attr(t, "src") && !hasAttr(t, "async") && !hasAttr(t, "defer") && (attr(t, "type") ?? "") !== "module",
  );
  checks.push(check("render-blocking", "performance", "Render-blocking resources",
    blockingScripts.length === 0 && styles.length <= 3 ? "pass" : blockingScripts.length <= 2 ? "warn" : "fail", 3,
    `${blockingScripts.length} blocking script(s) in <head>, ${styles.length} stylesheet(s) before first paint.`,
    blockingScripts.length === 0 ? "Nothing blocks first paint in the head — good."
      : "Add defer/async to head scripts, inline critical CSS, and load the rest asynchronously."));

  const modern = images.filter((t) => /\.(webp|avif|svg)(\?|$)/i.test(attr(t, "src") ?? "")).length;
  checks.push(check("image-formats", "performance", "Modern image formats",
    images.length === 0 || modern / images.length >= 0.7 ? "pass" : modern > 0 ? "warn" : "fail", 1,
    images.length === 0 ? "No <img> tags found." : `${modern} of ${images.length} images use WebP/AVIF/SVG.`,
    images.length === 0 ? "No images to optimise." : "Serve AVIF/WebP with responsive srcset; they are typically 25–50% smaller than JPEG/PNG."));

  const lazy = images.filter((t) => (attr(t, "loading") ?? "").toLowerCase() === "lazy").length;
  checks.push(check("lazy-images", "performance", "Lazy-loaded images",
    images.length <= 3 || lazy / images.length >= 0.5 ? "pass" : lazy > 0 ? "warn" : "fail", 1,
    images.length === 0 ? "No <img> tags found." : `${lazy} of ${images.length} images use loading="lazy".`,
    "Lazy-load below-the-fold images (keep the hero/LCP image eager with fetchpriority=\"high\")."));

  const sized = images.filter((t) => attr(t, "width") && attr(t, "height")).length;
  checks.push(check("image-dimensions", "performance", "Image dimensions (layout shift)",
    images.length === 0 || sized / images.length >= 0.8 ? "pass" : sized > 0 ? "warn" : "fail", 2,
    images.length === 0 ? "No <img> tags found." : `${sized} of ${images.length} images declare width and height.`,
    "Always set width/height (or aspect-ratio) so images don't shift layout as they load — a direct CLS win."));

  const fontLinks = findTags(html, "link").filter((t) => /fonts\.googleapis|fonts\.gstatic|\.woff2?/i.test(attr(t, "href") ?? ""));
  const fontDisplay = /display=swap/i.test(html) || fontLinks.length === 0;
  checks.push(check("fonts", "performance", "Font loading",
    fontDisplay ? "pass" : "warn", 1,
    fontLinks.length === 0 ? "No web-font stylesheet detected (system fonts are fastest)."
      : `${fontLinks.length} font resource(s); display=swap ${/display=swap/i.test(html) ? "present" : "not detected"}.`,
    fontDisplay ? "Fonts won't block text rendering." : "Add &display=swap and preconnect to the font origin so text paints immediately."));

  const hosts = new Set<string>();
  for (const t of [...scripts, ...styles, ...images]) {
    const src = attr(t, "src") ?? attr(t, "href");
    if (!src) continue;
    try { hosts.add(new URL(src, page.finalUrl).hostname); } catch { /* ignore */ }
  }
  hosts.delete(url.hostname);
  checks.push(check("third-parties", "performance", "Third-party origins",
    hosts.size <= 3 ? "pass" : hosts.size <= 7 ? "warn" : "fail", 1,
    `${hosts.size} third-party origin(s)${hosts.size ? `: ${[...hosts].slice(0, 5).join(", ")}` : ""}.`,
    hosts.size <= 3 ? "Few external dependencies — fewer DNS/TLS handshakes." : "Audit third parties: each adds DNS + TLS + download time. Self-host or lazy-load what you can."));

  checks.push(check("https", "performance", "HTTPS",
    url.protocol === "https:" ? "pass" : "fail", 2,
    url.protocol === "https:" ? "Served over HTTPS." : "Served over plain HTTP.",
    url.protocol === "https:" ? "Required for HTTP/2+, service workers and user trust." : "Get a free TLS certificate (e.g. Let's Encrypt) and redirect HTTP → HTTPS."));

  /* ----------------------------- Accessibility ----------------------------- */
  const htmlTag = findTags(html, "html")[0] ?? "";
  const lang = attr(htmlTag, "lang");
  checks.push(check("lang", "accessibility", "Page language declared",
    lang ? "pass" : "fail", 2,
    lang ? `<html lang="${lang}">` : "No lang attribute on <html>.",
    lang ? "Screen readers can pick the right pronunciation." : 'Add lang="en" (or your language) to <html> so assistive tech pronounces correctly.'));

  const viewport = metaContent(html, "viewport");
  checks.push(check("viewport", "accessibility", "Responsive viewport",
    viewport && !/user-scalable\s*=\s*no|maximum-scale\s*=\s*1(\.0)?\b/i.test(viewport) ? "pass" : viewport ? "warn" : "fail", 2,
    viewport ? `viewport: ${viewport}` : "No viewport meta tag.",
    viewport ? "Layout adapts to device width; never disable pinch-zoom." : 'Add <meta name="viewport" content="width=device-width, initial-scale=1">.'));

  const hs = headings(html);
  const h1s = hs.filter((h) => h.level === 1);
  checks.push(check("single-h1", "accessibility", "Single, descriptive H1",
    h1s.length === 1 && h1s[0].text ? "pass" : h1s.length > 0 ? "warn" : "fail", 2,
    h1s.length === 0 ? "No <h1> found." : `${h1s.length} <h1> found${h1s[0].text ? `: “${h1s[0].text.slice(0, 60)}”` : ""}.`,
    h1s.length === 1 ? "One clear page title for assistive tech and search." : "Use exactly one <h1> naming the page; demote the rest to <h2>."));

  let skips = 0;
  for (let i = 1; i < hs.length; i++) if (hs[i].level > hs[i - 1].level + 1) skips++;
  checks.push(check("heading-order", "accessibility", "Heading order",
    hs.length === 0 ? "warn" : skips === 0 ? "pass" : "fail", 2,
    hs.length === 0 ? "No headings found." : `${hs.length} headings, ${skips} level skip(s).`,
    skips === 0 ? "Headings nest logically — easy to navigate by ear." : "Don't skip levels (e.g. h2 → h4); headings are a table of contents for screen-reader users."));

  const withAlt = images.filter((t) => hasAttr(t, "alt")).length;
  checks.push(check("img-alt", "accessibility", "Image alt text",
    images.length === 0 || withAlt === images.length ? "pass" : withAlt / images.length >= 0.7 ? "warn" : "fail", 3,
    images.length === 0 ? "No <img> tags found." : `${withAlt} of ${images.length} images have an alt attribute.`,
    "Give informative images descriptive alt text; use alt=\"\" only for purely decorative images."));

  const inputs = findTags(html, "input").filter((t) => !["hidden", "submit", "button", "image"].includes((attr(t, "type") ?? "text").toLowerCase()));
  const labelFors = new Set(findTags(html, "label").map((t) => attr(t, "for")).filter(Boolean));
  const labelled = inputs.filter((t) =>
    (attr(t, "id") && labelFors.has(attr(t, "id"))) || attr(t, "aria-label") || attr(t, "aria-labelledby") || attr(t, "title"),
  ).length;
  checks.push(check("form-labels", "accessibility", "Form labels",
    inputs.length === 0 || labelled === inputs.length ? "pass" : labelled > 0 ? "warn" : "fail", 3,
    inputs.length === 0 ? "No form inputs found." : `${labelled} of ${inputs.length} inputs have an associated label.`,
    "Pair every input with a visible <label for=\"…\"> — placeholders are not labels."));

  const links = findElements(html, "a");
  const badLinks = links.filter(({ tag, inner }) => {
    const text = stripTags(inner).toLowerCase();
    return !text && !attr(tag, "aria-label") || ["click here", "here", "read more", "link"].includes(text);
  }).length;
  checks.push(check("link-text", "accessibility", "Descriptive link text",
    links.length === 0 || badLinks === 0 ? "pass" : badLinks / links.length < 0.1 ? "warn" : "fail", 2,
    `${links.length} links, ${badLinks} with empty or generic text (“click here” etc.).`,
    badLinks === 0 ? "Links make sense out of context." : "Rename generic links to describe their destination; screen-reader users often list links alone."));

  const buttons = findElements(html, "button");
  const unlabelledButtons = buttons.filter(({ tag, inner }) => !stripTags(inner) && !attr(tag, "aria-label") && !attr(tag, "title")).length;
  checks.push(check("button-labels", "accessibility", "Button labels",
    unlabelledButtons === 0 ? "pass" : "fail", 2,
    buttons.length === 0 ? "No <button> elements found." : `${buttons.length} buttons, ${unlabelledButtons} without an accessible name.`,
    unlabelledButtons === 0 ? "Every button announces what it does." : "Icon-only buttons need aria-label, e.g. aria-label=\"Close menu\"."));

  const positiveTabindex = (html.match(/tabindex\s*=\s*["']?[1-9]/gi) ?? []).length;
  const ids = [...html.matchAll(/\bid\s*=\s*"([^"]+)"/gi)].map((m) => m[1]);
  const dupIds = ids.length - new Set(ids).size;
  checks.push(check("aria-basics", "accessibility", "ARIA & focus basics",
    positiveTabindex === 0 && dupIds === 0 ? "pass" : "warn", 1,
    `${positiveTabindex} positive tabindex value(s), ${dupIds} duplicate id(s).`,
    positiveTabindex === 0 && dupIds === 0 ? "Natural tab order and unique ids keep assistive tech sane."
      : "Remove positive tabindex (let DOM order drive focus) and make ids unique so labels/ARIA references resolve."));

  const landmarks = ["main", "nav", "header", "footer"].filter((n) => new RegExp(`<${n}\\b`, "i").test(html));
  checks.push(check("landmarks", "accessibility", "Landmark regions",
    landmarks.includes("main") && landmarks.length >= 3 ? "pass" : landmarks.length > 0 ? "warn" : "fail", 1,
    landmarks.length ? `Found: ${landmarks.join(", ")}.` : "No semantic landmarks found.",
    "Use <header>, <nav>, <main> and <footer> so users can jump between regions."));

  const skipLink = /href\s*=\s*["']#(main|content|skip)/i.test(html);
  checks.push(check("skip-link", "accessibility", "Skip-to-content link",
    skipLink ? "pass" : "warn", 1,
    skipLink ? "A skip link to main content is present." : "No skip-to-content link detected.",
    skipLink ? "Keyboard users can bypass repeated navigation." : "Add a visually-hidden-until-focused “Skip to content” link as the first focusable element."));

  /* ---------------------------------- SEO ---------------------------------- */
  const title = titleText(html);
  checks.push(check("title", "seo", "Title tag",
    title && title.length >= 15 && title.length <= 65 ? "pass" : title ? "warn" : "fail", 3,
    title ? `“${title.slice(0, 80)}” (${title.length} chars)` : "No <title> found.",
    title ? "Aim for 30–60 characters, primary keyword first, unique per page."
      : "Add a unique, descriptive <title> — it's your headline in search results."));

  const desc = metaContent(html, "description");
  checks.push(check("meta-description", "seo", "Meta description",
    desc && desc.length >= 70 && desc.length <= 165 ? "pass" : desc ? "warn" : "fail", 2,
    desc ? `${desc.length} chars: “${desc.slice(0, 90)}…”` : "No meta description.",
    desc ? "70–160 characters, written like ad copy for the click." : "Add a meta description summarising the page in 70–160 characters."));

  const canonical = linkHref(html, "canonical");
  checks.push(check("canonical", "seo", "Canonical URL",
    canonical ? "pass" : "warn", 2,
    canonical ? `Canonical: ${canonical}` : "No rel=canonical link.",
    canonical ? "Search engines know the preferred URL." : "Add rel=canonical to consolidate duplicate/parameterised URLs."));

  const og = ["og:title", "og:description", "og:image", "og:type"].filter((k) => metaContent(html, k, "property"));
  checks.push(check("open-graph", "seo", "Open Graph tags",
    og.length >= 3 ? "pass" : og.length > 0 ? "warn" : "fail", 2,
    og.length ? `Present: ${og.join(", ")}.` : "No Open Graph tags — shared links will look bare.",
    "Add og:title, og:description, og:image (1200×630) and og:type for rich social previews."));

  const twitter = metaContent(html, "twitter:card");
  checks.push(check("twitter-card", "seo", "Twitter/X card",
    twitter ? "pass" : "warn", 1,
    twitter ? `twitter:card = ${twitter}` : "No twitter:card meta.",
    twitter ? "Links unfurl nicely on X/Twitter." : 'Add <meta name="twitter:card" content="summary_large_image">.'));

  const robotsMeta = (metaContent(html, "robots") ?? "").toLowerCase();
  checks.push(check("indexable", "seo", "Indexable (no noindex)",
    robotsMeta.includes("noindex") ? "fail" : "pass", 3,
    robotsMeta ? `robots meta: ${robotsMeta}` : "No robots meta — indexable by default.",
    robotsMeta.includes("noindex") ? "Remove noindex if this page should appear in search." : "Search engines may index this page."));

  checks.push(check("robots-txt", "seo", "robots.txt",
    robotsTxt ? "pass" : "warn", 1,
    robotsTxt ? "Found at /robots.txt." : "No /robots.txt found.",
    robotsTxt ? "Crawlers get explicit guidance." : "Add /robots.txt pointing to your sitemap, even if it allows everything."));

  checks.push(check("sitemap", "seo", "XML sitemap",
    sitemapXml ? "pass" : "warn", 1,
    sitemapXml ? "Found at /sitemap.xml." : "No /sitemap.xml found.",
    sitemapXml ? "Helps search engines discover every page." : "Generate /sitemap.xml (Next.js: app/sitemap.ts) and reference it in robots.txt."));

  const jsonLd = /application\/ld\+json/i.test(html);
  checks.push(check("structured-data", "seo", "Structured data (JSON-LD)",
    jsonLd ? "pass" : "warn", 1,
    jsonLd ? "JSON-LD structured data present." : "No JSON-LD structured data.",
    jsonLd ? "Eligible for rich results." : "Add schema.org JSON-LD (WebSite/Article/Product) for rich-result eligibility."));

  const favicon = linkHref(html, "icon") || linkHref(html, "shortcut");
  checks.push(check("favicon", "seo", "Favicon",
    favicon ? "pass" : "warn", 1,
    favicon ? `Icon: ${favicon.slice(0, 60)}` : "No favicon link declared.",
    favicon ? "Branded tab + search-result icon." : "Add a favicon (SVG + PNG fallback); Google shows it beside your result."));

  const urlOk = url.protocol === "https:" && url.pathname.length <= 80 && !/[A-Z_]/.test(url.pathname);
  checks.push(check("url-structure", "seo", "URL structure",
    urlOk ? "pass" : "warn", 1,
    `${url.pathname}${url.search ? " (with query string)" : ""}`,
    urlOk ? "Short, lowercase, readable URL." : "Prefer short, lowercase, hyphenated paths without tracking parameters."));

  checks.push(check("h1-seo", "seo", "H1 keyword signal",
    h1s.length === 1 && h1s[0].text.length >= 10 ? "pass" : h1s.length > 0 ? "warn" : "fail", 2,
    h1s.length ? `H1: “${h1s[0].text.slice(0, 70)}”` : "No H1 — search engines lose your main topic signal.",
    "One H1 that matches the page's primary topic/search intent."));

  return checks;
}
