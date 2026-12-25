# Frontend Performance Lab 🔬

Audit any public URL for **Performance, Accessibility and SEO** — with plain-English fixes, not just scores.

Paste a URL, and the app fetches the live page server-side, runs 30+ checks against its HTML and response headers, and returns scored categories with a concrete fix for every warning or failure.

> Built by [Abhisekh Sahoo](https://abhisekh.vercel.app) — frontend engineer specialising in React, Next.js and AI interfaces.

**Live demo:** https://frontend-performance-lab-chi.vercel.app

<!-- TODO: add screenshots
![Home](docs/screenshot-home.png)
![Results](docs/screenshot-results.png)
-->

## What it checks

**Performance** — TTFB, HTML size, compression, cache headers, script/style count, render-blocking resources, modern image formats, lazy loading, image dimensions (CLS), font loading, third-party origins, HTTPS.

**Accessibility** — `lang`, viewport (incl. zoom disabling), single H1, heading order, image alt coverage, form labels, link-text quality, button names, positive `tabindex`/duplicate ids, landmarks, skip link.

**SEO** — title & meta description quality, canonical, Open Graph, Twitter card, `noindex`, `robots.txt`, `sitemap.xml`, JSON-LD structured data, favicon, URL structure, H1 signal.

Plus: score rings, category/status filters, recent-audit history with a score-trend chart (localStorage), and a copyable text summary for sharing results.

## How scoring works

- Every check is **pass (1)**, **warn (0.5)** or **fail (0)**, weighted 1–3 by impact.
- Category score = `100 × Σ(weight × status) / Σ(weight)`.
- Overall = mean of the three category scores.

The model lives in [`src/lib/scoring.ts`](src/lib/scoring.ts) and every point is traceable to a named check in [`src/lib/checks.ts`](src/lib/checks.ts). This is a **lab audit of the delivered HTML** — pair it with Lighthouse/CrUX for real-user Core Web Vitals and manual testing for full WCAG coverage. Color-contrast is intentionally not scored: it can't be computed honestly from static HTML alone.

## Architecture

```
src/
  app/
    page.tsx              # UI: form, score rings, filters, history, trend
    layout.tsx            # metadata, skip link
    api/audit/route.ts    # POST /api/audit — the backend
  components/ScoreRing.tsx
  lib/
    fetchPage.ts          # SSRF-guarded fetcher (DNS checks, redirect re-validation,
                          # timeouts, 2 MB cap) + robots/sitemap probes
    checks.ts             # the 30+ audit checks
    html.ts               # dependency-free HTML inspection helpers
    scoring.ts            # documented scoring model
    types.ts              # shared typed API contract
    *.test.ts             # vitest unit tests (scoring, checks, SSRF guard)
```

One Next.js deployment serves both frontend and API — no separate backend to host.

**Security:** the audit endpoint refuses non-HTTP(S) schemes, localhost/internal hosts, and any hostname resolving to a private/loopback/link-local address; redirects are followed manually and re-validated per hop.

## API

```bash
curl -X POST https://your-deployment.vercel.app/api/audit \
  -H 'content-type: application/json' \
  -d '{"url": "https://example.com"}'
```

Returns typed JSON: `scores`, `counts`, `timing`, `meta`, and `checks[]` (each with `status`, `detail`, `fix`).

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # unit tests
npm run lint && npm run typecheck
npm run build      # production build
```

Requires Node ≥ 20. No environment variables needed.

## Deploy

**Vercel (recommended):** import this repo at [vercel.com/new](https://vercel.com/new) — framework preset *Next.js*, no env vars, deploy. Or from the CLI:

```bash
npx vercel --prod
```

Any Node host works too: `npm run build && npm start`.

## Roadmap ideas

- Lighthouse/CrUX field-data integration for real Core Web Vitals
- Headless-browser pass for JS-rendered pages and true contrast checks
- Shareable result URLs + PDF export
- Scheduled re-audits with score-change alerts

## License

MIT © Abhisekh Sahoo
