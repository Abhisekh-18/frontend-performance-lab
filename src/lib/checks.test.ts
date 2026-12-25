import { describe, expect, it } from "vitest";
import { runChecks } from "./checks";
import type { FetchedPage } from "./fetchPage";

function fakePage(html: string, headers: Record<string, string> = {}): FetchedPage {
  return {
    finalUrl: "https://example.com/",
    statusCode: 200,
    headers: new Headers(headers),
    html,
    htmlBytes: new TextEncoder().encode(html).length,
    ttfbMs: 120,
    totalMs: 200,
    redirects: 0,
  };
}

const GOOD = `<!doctype html><html lang="en"><head>
<title>A well-made example page for testing audits</title>
<meta name="description" content="A sufficiently long meta description that explains this example page clearly for searchers and social previews alike.">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta property="og:title" content="Example"><meta property="og:description" content="Desc">
<meta property="og:image" content="https://example.com/og.png"><meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<link rel="canonical" href="https://example.com/"><link rel="icon" href="/favicon.svg">
<script type="application/ld+json">{"@context":"https://schema.org"}</script>
</head><body><a href="#main">Skip to content</a>
<header><nav><a href="/about">About our team</a></nav></header>
<main id="main"><h1>Welcome to the example</h1><h2>Details</h2>
<img src="/hero.webp" alt="Team collaborating" width="1200" height="630">
<label for="email">Email</label><input id="email" type="email">
<button aria-label="Close">×</button></main><footer>Bye</footer></body></html>`;

const BAD = `<html><head></head><body><h2>Hi</h2><h4>Skip</h4>
<img src="/a.jpg"><a href="/x">click here</a><input type="text"><button></button>
</body></html>`;

describe("runChecks", () => {
  it("passes most checks on a well-made page", () => {
    const checks = runChecks({
      page: fakePage(GOOD, { "content-encoding": "br", "cache-control": "public, max-age=3600" }),
      robotsTxt: true, sitemapXml: true,
    });
    const fails = checks.filter((c) => c.status === "fail");
    expect(checks.length).toBeGreaterThanOrEqual(28);
    expect(fails).toEqual([]);
  });

  it("flags the classic failures on a bare page", () => {
    const checks = runChecks({ page: fakePage(BAD), robotsTxt: false, sitemapXml: false });
    const byId = Object.fromEntries(checks.map((c) => [c.id, c.status]));
    expect(byId["lang"]).toBe("fail");
    expect(byId["title"]).toBe("fail");
    expect(byId["meta-description"]).toBe("fail");
    expect(byId["img-alt"]).toBe("fail");
    expect(byId["form-labels"]).toBe("fail");
    expect(byId["heading-order"]).toBe("fail");
    expect(byId["compression"]).toBe("fail");
  });

  it("every check carries a detail and a fix", () => {
    const checks = runChecks({ page: fakePage(BAD), robotsTxt: false, sitemapXml: false });
    for (const c of checks) {
      expect(c.detail.length, c.id).toBeGreaterThan(0);
      expect(c.fix.length, c.id).toBeGreaterThan(0);
    }
  });
});
