"use client";

import { useEffect, useMemo, useState } from "react";
import ScoreRing, { RING_COLORS } from "@/components/ScoreRing";
import type { AuditResult, Category, Status } from "@/lib/types";

const SAMPLES = ["https://example.com", "https://abhisekh.vercel.app", "https://nextjs.org", "https://developer.mozilla.org"];
const CATEGORIES: { id: Category | "all"; label: string }[] = [
  { id: "all", label: "All checks" },
  { id: "performance", label: "Performance" },
  { id: "accessibility", label: "Accessibility" },
  { id: "seo", label: "SEO" },
];
const STATUSES: { id: Status | "all"; label: string }[] = [
  { id: "all", label: "Any status" },
  { id: "fail", label: "Failing" },
  { id: "warn", label: "Warnings" },
  { id: "pass", label: "Passing" },
];

interface HistoryEntry {
  url: string;
  at: string;
  overall: number;
  performance: number;
  accessibility: number;
  seo: number;
}

const CATEGORY_COLOR: Record<Category, string> = {
  performance: "text-[#4338ca]",
  accessibility: "text-[#0f766e]",
  seo: "text-[#b45309]",
};

const STATUS_STYLE: Record<Status, { badge: string; icon: string; label: string }> = {
  pass: { badge: "bg-[#ecfdf5] text-[#047857] ring-1 ring-inset ring-[#047857]/30", icon: "✓", label: "Pass" },
  warn: { badge: "bg-[#fef3c7] text-[#92400e] ring-1 ring-inset ring-[#92400e]/30", icon: "!", label: "Warn" },
  fail: { badge: "bg-[#fff1f2] text-[#be123c] ring-1 ring-inset ring-[#be123c]/30", icon: "✕", label: "Fail" },
};

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const [category, setCategory] = useState<Category | "all">("all");
  const [status, setStatus] = useState<Status | "all">("all");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    // Hydrate history from localStorage after mount (unavailable during SSR).
    try {
      const raw = localStorage.getItem("fpl-history");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setHistory(JSON.parse(raw) as HistoryEntry[]);
    } catch { /* history is best-effort */ }
  }, []);

  async function runAudit(target: string) {
    const trimmed = target.trim();
    if (!trimmed || loading) return;
    setLoading(true);
    setError(null);
    setCopied(false);
    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });
      const data = (await res.json()) as AuditResult | { error: string };
      if (!res.ok || "error" in data) {
        throw new Error("error" in data ? data.error : `Audit failed (HTTP ${res.status}).`);
      }
      setResult(data);
      setCategory("all");
      setStatus("all");
      const entry: HistoryEntry = {
        url: data.finalUrl,
        at: data.fetchedAt,
        overall: data.scores.overall,
        performance: data.scores.performance,
        accessibility: data.scores.accessibility,
        seo: data.scores.seo,
      };
      setHistory((prev) => {
        const next = [entry, ...prev].slice(0, 12);
        try { localStorage.setItem("fpl-history", JSON.stringify(next)); } catch { /* ignore */ }
        return next;
      });
    } catch (err) {
      setResult(null);
      setError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const visibleChecks = useMemo(() => {
    if (!result) return [];
    const order: Record<Status, number> = { fail: 0, warn: 1, pass: 2 };
    return result.checks
      .filter((c) => (category === "all" || c.category === category) && (status === "all" || c.status === status))
      .sort((a, b) => order[a.status] - order[b.status] || b.weight - a.weight);
  }, [result, category, status]);

  async function copySummary() {
    if (!result) return;
    const topFixes = result.checks
      .filter((c) => c.status !== "pass")
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 3)
      .map((c) => `• ${c.title}: ${c.fix}`)
      .join("\n");
    const text =
      `Frontend Performance Lab audit — ${result.finalUrl}\n` +
      `Overall ${result.scores.overall}/100 · Performance ${result.scores.performance} · Accessibility ${result.scores.accessibility} · SEO ${result.scores.seo}\n` +
      `${result.counts.pass} passed, ${result.counts.warn} warnings, ${result.counts.fail} failing\n` +
      (topFixes ? `Top fixes:\n${topFixes}` : "No fixes needed — clean sweep!");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch { setCopied(false); }
  }

  const trend = [...history].reverse();
  const trendPoints = trend.length > 1
    ? trend.map((h, i) => `${(i / (trend.length - 1)) * 260},${44 - (h.overall / 100) * 40}`).join(" ")
    : "";

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 sm:px-6">
      <header className="flex items-center justify-between py-6">
        <p className="font-display text-xl font-bold tracking-tight">
          Frontend <span className="text-[#4f46e5]">Performance Lab</span>
        </p>
        <a className="text-sm text-[#5c5872] underline-offset-4 hover:text-[#3730a3] hover:underline"
          href="https://github.com/Abhisekh-18" target="_blank" rel="noreferrer">
          by Abhisekh Sahoo ↗
        </a>
      </header>

      <main id="main" className="flex-1">
        <section aria-labelledby="hero-heading" className="py-8 sm:py-12">
          <h1 id="hero-heading" className="font-display max-w-3xl text-4xl font-bold leading-tight tracking-tight sm:text-6xl">
            How fast, accessible &amp; findable is your site, <span className="italic text-[#c2410c]">really?</span>
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-[#5c5872]">
            Paste any public URL. We fetch it server-side and run 30+ checks across
            Performance, Accessibility and SEO — every score comes with the fix, in plain English.
          </p>

          <form
            className="mt-8 flex flex-col gap-3 sm:flex-row"
            onSubmit={(e) => { e.preventDefault(); void runAudit(url); }}
          >
            <div className="flex-1">
              <label htmlFor="audit-url" className="sr-only">URL to audit</label>
              <input
                id="audit-url" type="text" inputMode="url" autoComplete="url" spellCheck={false}
                placeholder="https://your-website.com"
                value={url} onChange={(e) => setUrl(e.target.value)}
                aria-describedby={error ? "audit-error" : undefined}
                className="w-full rounded-xl border border-[#d8cfc0] bg-white px-4 py-3.5 shadow-sm text-base placeholder:text-[#625e75]"
              />
            </div>
            <button
              type="submit" disabled={loading || !url.trim()}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#4f46e5] px-6 py-3.5 font-bold text-white shadow-sm transition hover:bg-[#3730a3] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading ? <><span className="spinner" aria-hidden="true" /> Auditing…</> : "Run audit"}
            </button>
          </form>

          <div className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-[#5c5872]">Try:</span>
            {SAMPLES.map((s) => (
              <button key={s} type="button" disabled={loading}
                onClick={() => { setUrl(s); void runAudit(s); }}
                className="rounded-full border border-[#d8cfc0] bg-white px-3 py-1.5 shadow-sm hover:border-[#4f46e5] hover:text-[#3730a3] disabled:opacity-50">
                {s.replace("https://", "")}
              </button>
            ))}
          </div>

          {error && (
            <p id="audit-error" role="alert"
              className="mt-6 rounded-xl border border-[#be123c]/30 bg-[#fff1f2] px-4 py-3 font-medium text-[#881337] shadow-sm">
              {error}
            </p>
          )}
          <p aria-live="polite" className="sr-only">
            {loading ? "Running audit…" : result ? `Audit complete. Overall score ${result.scores.overall} out of 100.` : ""}
          </p>
        </section>

        {result && (
          <section aria-labelledby="results-heading" className="pb-16">
            <div className="rounded-2xl border border-[#e5ddd0] bg-white p-6 shadow-[0_1px_3px_rgba(35,32,63,0.06),0_12px_32px_rgba(35,32,63,0.07)]">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 id="results-heading" className="font-display text-2xl font-bold">Audit results</h2>
                  <p className="mt-1 break-all text-[#5c5872]">
                    <a className="underline-offset-4 hover:text-[#3730a3] hover:underline" href={result.finalUrl} target="_blank" rel="noreferrer">
                      {result.finalUrl}
                    </a>
                    {result.meta.title ? <> — “{result.meta.title}”</> : null}
                  </p>
                  <p className="mt-1 text-sm text-[#5c5872]">
                    HTTP {result.statusCode} · TTFB {result.timing.ttfbMs} ms · fetched in {result.timing.totalMs} ms ·
                    HTML {Math.max(1, Math.round(result.htmlBytes / 1024))} KB ·{" "}
                    {result.counts.pass} passed, {result.counts.warn} warnings, {result.counts.fail} failing
                  </p>
                </div>
                <button type="button" onClick={() => void copySummary()}
                  className="rounded-xl border border-[#d8cfc0] bg-white px-4 py-2.5 font-semibold shadow-sm hover:border-[#4f46e5] hover:text-[#3730a3]">
                  {copied ? "Copied ✓" : "Copy summary"}
                </button>
              </div>

              <div className="mt-8 grid grid-cols-2 items-start justify-items-center gap-6 lg:grid-cols-4">
                <ScoreRing label="Overall" score={result.scores.overall} large color={RING_COLORS.overall} />
                <ScoreRing label="Performance" score={result.scores.performance} color={RING_COLORS.performance} />
                <ScoreRing label="Accessibility" score={result.scores.accessibility} color={RING_COLORS.accessibility} />
                <ScoreRing label="SEO" score={result.scores.seo} color={RING_COLORS.seo} />
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-2" role="tablist" aria-label="Filter checks by category">
              {CATEGORIES.map((c) => (
                <button key={c.id} role="tab" aria-selected={category === c.id} type="button"
                  onClick={() => setCategory(c.id)}
                  className={`rounded-full px-4 py-2 font-semibold ${category === c.id
                    ? "bg-[#4f46e5] text-white shadow-sm"
                    : "border border-[#d8cfc0] bg-white shadow-sm hover:border-[#4f46e5] hover:text-[#3730a3]"}`}>
                  {c.label}
                </button>
              ))}
              <label className="ml-auto flex items-center gap-2 text-sm text-[#5c5872]">
                Status
                <select value={status} onChange={(e) => setStatus(e.target.value as Status | "all")}
                  className="rounded-lg border border-[#d8cfc0] bg-white px-3 py-2 shadow-sm text-[#23203f]">
                  {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </label>
            </div>

            {visibleChecks.length === 0 ? (
              <p className="mt-6 rounded-xl border border-[#e5ddd0] bg-white px-4 py-6 shadow-sm text-center text-[#5c5872]">
                No checks match this filter.
              </p>
            ) : (
              <ul className="mt-6 space-y-3">
                {visibleChecks.map((c) => {
                  const style = STATUS_STYLE[c.status];
                  return (
                    <li key={c.id} className="rounded-2xl border border-[#e5ddd0] bg-white p-5 shadow-[0_1px_3px_rgba(35,32,63,0.05),0_8px_24px_rgba(35,32,63,0.05)]">
                      <div className="flex flex-wrap items-center gap-3">
                        <span aria-hidden="true" className={`inline-flex h-7 w-7 items-center justify-center rounded-full font-bold ${style.badge}`}>
                          {style.icon}
                        </span>
                        <h3 className="font-bold">{c.title}</h3>
                        <span className={`text-xs font-semibold uppercase tracking-wider ${CATEGORY_COLOR[c.category]}`}>
                          {c.category} · {style.label}
                        </span>
                      </div>
                      <p className="mt-2 text-[#33304d]">{c.detail}</p>
                      <p className="mt-1 text-[#5c5872]">
                        <span className="font-semibold text-[#3730a3]">{c.status === "pass" ? "Why it matters: " : "Fix: "}</span>
                        {c.fix}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}

        {history.length > 0 && (
          <section aria-labelledby="history-heading" className="pb-16">
            <h2 id="history-heading" className="font-display text-2xl font-bold">Recent audits</h2>
            {trend.length > 1 && (
              <figure className="mt-4 rounded-2xl border border-[#e5ddd0] bg-white p-5 shadow-[0_1px_3px_rgba(35,32,63,0.05),0_8px_24px_rgba(35,32,63,0.05)]">
                <figcaption className="text-sm text-[#5c5872]">Overall score trend (oldest → newest)</figcaption>
                <svg viewBox="0 0 260 48" className="mt-2 h-16 w-full" role="img"
                  aria-label={`Score trend: ${trend.map((h) => h.overall).join(", ")}`}>
                  <polyline points={trendPoints} fill="none" stroke="#4f46e5" strokeWidth="2.5" strokeLinejoin="round" />
                  {trend.map((h, i) => (
                    <circle key={`${h.at}-${i}`} cx={(i / (trend.length - 1)) * 260} cy={44 - (h.overall / 100) * 40} r="3.5" fill="#c2410c" stroke="#ffffff" strokeWidth="1.5" />
                  ))}
                </svg>
              </figure>
            )}
            <ul className="mt-4 divide-y divide-[#e5ddd0] rounded-2xl border border-[#e5ddd0] bg-white shadow-[0_1px_3px_rgba(35,32,63,0.05),0_8px_24px_rgba(35,32,63,0.05)]">
              {history.map((h, i) => (
                <li key={`${h.at}-${i}`}>
                  <button type="button" disabled={loading}
                    onClick={() => { setUrl(h.url); void runAudit(h.url); }}
                    className="flex w-full flex-wrap items-center gap-x-4 gap-y-1 px-5 py-3.5 text-left hover:bg-[#f3efe7] disabled:opacity-50">
                    <span className="min-w-0 flex-1 truncate font-medium">{h.url}</span>
                    <span className="text-sm text-[#5c5872]">
                      P {h.performance} · A {h.accessibility} · SEO {h.seo}
                    </span>
                    <span className="rounded-full bg-[#eef2ff] px-2.5 py-0.5 font-bold text-[#3730a3]">{h.overall}</span>
                    <time className="text-xs text-[#625e75]" dateTime={h.at}>
                      {new Date(h.at).toLocaleString()}
                    </time>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section aria-labelledby="how-heading" className="pb-16">
          <h2 id="how-heading" className="font-display text-2xl font-bold">How scoring works</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              ["Real checks, no vibes", "We fetch the live page and inspect its HTML and response headers — timing, compression, alt text, meta tags and more."],
              ["Weighted & traceable", "Each check is pass / warn / fail with a weight by impact. Category scores are weighted averages; overall is their mean."],
              ["Fixes, not just scores", "Every failing or warning check ships with a concrete next step you can hand to a developer today."],
            ].map(([title, body]) => (
              <article key={title} className="rounded-2xl border border-[#e5ddd0] bg-white p-5 shadow-[0_1px_3px_rgba(35,32,63,0.05),0_8px_24px_rgba(35,32,63,0.05)]">
                <h3 className="font-display text-lg font-bold text-[#3730a3]">{title}</h3>
                <p className="mt-2 text-[#5c5872]">{body}</p>
              </article>
            ))}
          </div>
          <p className="mt-4 text-sm text-[#625e75]">
            Note: this is a lab audit of the delivered HTML — pair it with Lighthouse / field data (CrUX) for
            real-user Core Web Vitals, and manual testing for full WCAG coverage.
          </p>
        </section>
      </main>

      <footer className="border-t border-[#e5ddd0] py-6 text-sm text-[#5c5872]">
        Built by <a className="underline-offset-4 hover:text-[#3730a3] hover:underline" href="https://abhisekh.vercel.app" target="_blank" rel="noreferrer">Abhisekh Sahoo</a>
        {" "}· Next.js + TypeScript · MIT licensed
      </footer>
    </div>
  );
}
