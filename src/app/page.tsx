"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@astryxdesign/core/AppShell";
import { TopNav, TopNavHeading } from "@astryxdesign/core/TopNav";
import { Layout } from "@astryxdesign/core/Layout";
import { VStack } from "@astryxdesign/core/VStack";
import { HStack } from "@astryxdesign/core/HStack";
import { StackItem } from "@astryxdesign/core/Stack";
import { Grid } from "@astryxdesign/core/Grid";
import { Section } from "@astryxdesign/core/Section";
import { Card } from "@astryxdesign/core/Card";
import { Heading } from "@astryxdesign/core/Heading";
import { Text } from "@astryxdesign/core/Text";
import { Button } from "@astryxdesign/core/Button";
import { TextInput } from "@astryxdesign/core/TextInput";
import { TabList, Tab } from "@astryxdesign/core/TabList";
import { SegmentedControl, SegmentedControlItem } from "@astryxdesign/core/SegmentedControl";
import { ProgressBar } from "@astryxdesign/core/ProgressBar";
import { List, ListItem } from "@astryxdesign/core/List";
import { StatusDot } from "@astryxdesign/core/StatusDot";
import { Badge } from "@astryxdesign/core/Badge";
import { Banner } from "@astryxdesign/core/Banner";
import { EmptyState } from "@astryxdesign/core/EmptyState";
import { Skeleton } from "@astryxdesign/core/Skeleton";
import { Divider } from "@astryxdesign/core/Divider";
import { Link } from "@astryxdesign/core/Link";
import { Icon } from "@astryxdesign/core/Icon";
import { MetadataList, MetadataListItem } from "@astryxdesign/core/MetadataList";
import { useAnnounce } from "@astryxdesign/core/hooks";
import type { AuditResult, Category, Status } from "@/lib/types";

const SAMPLES = [
  "https://example.com",
  "https://abhisekh.vercel.app",
  "https://nextjs.org",
  "https://developer.mozilla.org",
];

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

const CATEGORY_LABEL: Record<Category, string> = {
  performance: "Performance",
  accessibility: "Accessibility",
  seo: "SEO",
};

const STATUS_META: Record<
  Status,
  { label: string; dot: "success" | "warning" | "error" }
> = {
  pass: { label: "Pass", dot: "success" },
  warn: { label: "Warning", dot: "warning" },
  fail: { label: "Fail", dot: "error" },
};

interface HistoryEntry {
  url: string;
  at: string;
  overall: number;
  performance: number;
  accessibility: number;
  seo: number;
}

function scoreVariant(score: number): "success" | "warning" | "error" {
  if (score >= 90) return "success";
  if (score >= 50) return "warning";
  return "error";
}

function scoreGrade(score: number): string {
  if (score >= 90) return "Good";
  if (score >= 50) return "Needs improvement";
  return "Poor";
}

function ScoreTile({
  label,
  score,
  detail,
}: {
  label: string;
  score: number;
  detail: string;
}) {
  return (
    <Card padding={5} elevation="low">
      <VStack gap={2}>
        <HStack gap={2} vAlign="center" justify="between">
          <Text type="label" color="secondary">
            {label}
          </Text>
          <StatusDot variant={scoreVariant(score)} label={`${label}: ${scoreGrade(score)}`} />
        </HStack>
        <HStack gap={1} vAlign="end">
          <Text size="4xl" weight="bold" hasTabularNumbers>
            {score}
          </Text>
          <Text color="secondary" hasTabularNumbers>
            / 100
          </Text>
        </HStack>
        <ProgressBar
          label={`${label} score`}
          isLabelHidden
          value={score}
          variant={scoreVariant(score)}
        />
        <Text type="supporting" color="secondary">
          {scoreGrade(score)} · {detail}
        </Text>
      </VStack>
    </Card>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);
  const [category, setCategory] = useState<Category | "all">("all");
  const [status, setStatus] = useState<Status | "all">("all");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [copied, setCopied] = useState(false);
  const announce = useAnnounce();

  useEffect(() => {
    // Hydrate history from localStorage after mount (unavailable during SSR).
    try {
      const raw = localStorage.getItem("fpl-history");
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setHistory(JSON.parse(raw) as HistoryEntry[]);
    } catch {
      /* history is best-effort */
    }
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
      announce(`Audit complete. Overall score ${data.scores.overall} out of 100.`);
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
        try {
          localStorage.setItem("fpl-history", JSON.stringify(next));
        } catch {
          /* ignore */
        }
        return next;
      });
    } catch (err) {
      setResult(null);
      const message = err instanceof Error ? err.message : "Something went wrong. Please try again.";
      setError(message);
      announce(`Audit failed. ${message}`, "assertive");
    } finally {
      setLoading(false);
    }
  }

  const visibleChecks = useMemo(() => {
    if (!result) return [];
    const order: Record<Status, number> = { fail: 0, warn: 1, pass: 2 };
    return result.checks
      .filter(
        (c) =>
          (category === "all" || c.category === category) &&
          (status === "all" || c.status === status),
      )
      .sort((a, b) => order[a.status] - order[b.status] || b.weight - a.weight);
  }, [result, category, status]);

  const categoryCounts = useMemo(() => {
    const counts: Record<Category | "all", number> = {
      all: result?.checks.length ?? 0,
      performance: 0,
      accessibility: 0,
      seo: 0,
    };
    for (const check of result?.checks ?? []) counts[check.category] += 1;
    return counts;
  }, [result]);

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
    } catch {
      setCopied(false);
    }
  }

  const trend = [...history].reverse();
  const trendPoints =
    trend.length > 1
      ? trend
          .map((h, i) => `${(i / (trend.length - 1)) * 260},${44 - (h.overall / 100) * 40}`)
          .join(" ")
      : "";

  return (
    <AppShell
      height="auto"
      variant="surface"
      topNav={
        <TopNav
          label="Primary"
          heading={
            <TopNavHeading
              heading="Frontend Performance Lab"
              subheading="Performance · Accessibility · SEO"
              headingHref="/"
            />
          }
          endContent={
            <HStack gap={4} vAlign="center">
              <Link href="https://github.com/Abhisekh-18/frontend-performance-lab" isExternalLink>
                GitHub
              </Link>
              <Link href="https://abhisekh.vercel.app" isExternalLink>
                Abhisekh Sahoo
              </Link>
            </HStack>
          }
        />
      }
    >
      <Layout contentWidth={1120} padding={4}>
        <VStack gap={10} paddingBlock={6}>
          {/* ---------- Hero + audit console ---------- */}
          <Grid columns={{ minWidth: 340, max: 2 }} gap={8} align="center">
            <VStack gap={4}>
              <Text type="label" color="accent">
                WEBSITE AUDIT
              </Text>
              <Heading level={1} type="display-2" textWrap="balance">
                How fast, accessible &amp; findable is your site, really?
              </Heading>
              <Text type="large" color="secondary" as="p">
                Paste any public URL. We fetch it server-side and run 35 checks across
                Performance, Accessibility and SEO — every score comes with the fix, in plain
                English.
              </Text>
              <HStack gap={5} wrap="wrap">
                <VStack gap={0}>
                  <Text size="xl" weight="bold" hasTabularNumbers>
                    35
                  </Text>
                  <Text type="supporting" color="secondary">
                    checks per audit
                  </Text>
                </VStack>
                <VStack gap={0}>
                  <Text size="xl" weight="bold" hasTabularNumbers>
                    3
                  </Text>
                  <Text type="supporting" color="secondary">
                    scored categories
                  </Text>
                </VStack>
                <VStack gap={0}>
                  <Text size="xl" weight="bold">
                    Fixes
                  </Text>
                  <Text type="supporting" color="secondary">
                    not just numbers
                  </Text>
                </VStack>
              </HStack>
            </VStack>

            <Card padding={6} elevation="med">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runAudit(url);
                }}
              >
                <VStack gap={4}>
                  <VStack gap={1}>
                    <Heading level={2}>Run an audit</Heading>
                    <Text color="secondary" as="p">
                      Any public page works. Private and internal addresses are refused.
                    </Text>
                  </VStack>
                  <TextInput
                    label="URL to audit"
                    type="url"
                    inputMode="url"
                    autoComplete="url"
                    hasSpellCheck={false}
                    placeholder="https://your-website.com"
                    value={url}
                    onChange={(value) => setUrl(value)}
                    isDisabled={loading}
                    status={error ? { type: "error", message: error } : undefined}
                    width="100%"
                  />
                  <Button
                    label={loading ? "Auditing…" : "Run audit"}
                    type="submit"
                    variant="primary"
                    size="lg"
                    isLoading={loading}
                    isDisabled={!url.trim()}
                    icon={<Icon icon="search" />}
                  />
                  <Divider label="or try a sample" />
                  <HStack gap={2} wrap="wrap">
                    {SAMPLES.map((sample) => (
                      <Button
                        key={sample}
                        label={sample.replace("https://", "")}
                        size="sm"
                        isDisabled={loading}
                        onClick={() => {
                          setUrl(sample);
                          void runAudit(sample);
                        }}
                      />
                    ))}
                  </HStack>
                </VStack>
              </form>
            </Card>
          </Grid>

          {error && !loading ? (
            <Banner
              status="error"
              title="That audit could not run"
              description={error}
              container="card"
            />
          ) : null}

          {/* ---------- Loading ---------- */}
          {loading ? (
            <Section variant="transparent" padding={0}>
              <VStack gap={4}>
                <Heading level={2}>Auditing {url.trim()}…</Heading>
                <ProgressBar label="Audit in progress" isLabelHidden isIndeterminate />
                <Grid columns={{ minWidth: 220, max: 4 }} gap={4}>
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} height={132} index={i} />
                  ))}
                </Grid>
                <Skeleton height={220} index={4} />
              </VStack>
            </Section>
          ) : null}

          {/* ---------- Results ---------- */}
          {result && !loading ? (
            <Section variant="transparent" padding={0}>
              <VStack gap={6}>
                <HStack gap={4} vAlign="start" justify="between" wrap="wrap">
                  <VStack gap={1}>
                    <Heading level={2}>Audit results</Heading>
                    <Text color="secondary" as="p">
                      <Link href={result.finalUrl} isExternalLink>
                        {result.finalUrl}
                      </Link>
                      {result.meta.title ? ` — “${result.meta.title}”` : ""}
                    </Text>
                  </VStack>
                  <Button
                    label={copied ? "Copied" : "Copy summary"}
                    icon={<Icon icon={copied ? "check" : "copy"} />}
                    onClick={() => void copySummary()}
                  />
                </HStack>

                <MetadataList columns="multi" orientation="horizontal">
                  <MetadataListItem label="HTTP status">{result.statusCode}</MetadataListItem>
                  <MetadataListItem label="Time to first byte">
                    {result.timing.ttfbMs} ms
                  </MetadataListItem>
                  <MetadataListItem label="Fetched in">{result.timing.totalMs} ms</MetadataListItem>
                  <MetadataListItem label="HTML size">
                    {Math.max(1, Math.round(result.htmlBytes / 1024))} KB
                  </MetadataListItem>
                  <MetadataListItem label="Checks">
                    {result.counts.pass} passed · {result.counts.warn} warnings ·{" "}
                    {result.counts.fail} failing
                  </MetadataListItem>
                </MetadataList>

                <Grid columns={{ minWidth: 220, max: 4 }} gap={4}>
                  <ScoreTile
                    label="Overall"
                    score={result.scores.overall}
                    detail={`${result.checks.length} checks`}
                  />
                  <ScoreTile
                    label="Performance"
                    score={result.scores.performance}
                    detail={`${categoryCounts.performance} checks`}
                  />
                  <ScoreTile
                    label="Accessibility"
                    score={result.scores.accessibility}
                    detail={`${categoryCounts.accessibility} checks`}
                  />
                  <ScoreTile
                    label="SEO"
                    score={result.scores.seo}
                    detail={`${categoryCounts.seo} checks`}
                  />
                </Grid>

                <VStack gap={4}>
                  <HStack gap={4} vAlign="center" justify="between" wrap="wrap">
                    <TabList
                      value={category}
                      onChange={(value) => setCategory(value as Category | "all")}
                      hasDivider
                    >
                      {CATEGORIES.map((c) => (
                        <Tab
                          key={c.id}
                          value={c.id}
                          label={c.label}
                          endContent={<Badge label={categoryCounts[c.id]} />}
                        />
                      ))}
                    </TabList>
                    <SegmentedControl
                      label="Filter checks by status"
                      value={status}
                      onChange={(value) => setStatus(value as Status | "all")}
                      size="sm"
                    >
                      {STATUSES.map((s) => (
                        <SegmentedControlItem key={s.id} value={s.id} label={s.label} />
                      ))}
                    </SegmentedControl>
                  </HStack>

                  {visibleChecks.length === 0 ? (
                    <EmptyState
                      title="No checks match this filter"
                      description="Try a different category or status — the full audit is still here."
                      headingLevel={3}
                    />
                  ) : (
                    <List hasDividers density="spacious" edge="flush">
                      {visibleChecks.map((check) => (
                        <ListItem
                          key={check.id}
                          align="start"
                          startContent={
                            <StatusDot
                              variant={STATUS_META[check.status].dot}
                              label={`${CATEGORY_LABEL[check.category]} check: ${STATUS_META[check.status].label}`}
                            />
                          }
                          label={
                            <HStack gap={3} vAlign="center" wrap="wrap">
                              <Text weight="semibold">{check.title}</Text>
                              <Text type="supporting" color="secondary">
                                {CATEGORY_LABEL[check.category]} ·{" "}
                                {STATUS_META[check.status].label}
                              </Text>
                            </HStack>
                          }
                          description={
                            <VStack gap={1}>
                              <Text as="p">{check.detail}</Text>
                              <Text as="p" color="secondary">
                                <Text weight="semibold" color="primary">
                                  {check.status === "pass" ? "Why it matters: " : "Fix: "}
                                </Text>
                                {check.fix}
                              </Text>
                            </VStack>
                          }
                        />
                      ))}
                    </List>
                  )}
                </VStack>
              </VStack>
            </Section>
          ) : null}

          {/* ---------- Empty state: what you get ---------- */}
          {!result && !loading ? (
            <Section variant="muted" padding={6}>
              <VStack gap={5}>
                <VStack gap={1}>
                  <Heading level={2}>What an audit covers</Heading>
                  <Text color="secondary" as="p">
                    The same three lenses a senior frontend engineer would use in a review.
                  </Text>
                </VStack>
                <Grid columns={{ minWidth: 260, max: 3 }} gap={6}>
                  <VStack gap={2}>
                    <Heading level={3}>Performance</Heading>
                    <Text color="secondary" as="p">
                      Time to first byte, HTML weight, compression, caching, render-blocking
                      resources, image formats and dimensions, font loading, third parties.
                    </Text>
                  </VStack>
                  <VStack gap={2}>
                    <Heading level={3}>Accessibility</Heading>
                    <Text color="secondary" as="p">
                      Language, viewport, heading structure, alt text, form labels, link and
                      button names, landmarks, skip links, duplicate ids.
                    </Text>
                  </VStack>
                  <VStack gap={2}>
                    <Heading level={3}>SEO</Heading>
                    <Text color="secondary" as="p">
                      Title and description quality, canonical, Open Graph, robots.txt, sitemap,
                      structured data, favicon and URL structure.
                    </Text>
                  </VStack>
                </Grid>
              </VStack>
            </Section>
          ) : null}

          {/* ---------- History ---------- */}
          {history.length > 0 ? (
            <Section variant="transparent" padding={0}>
              <VStack gap={4}>
                <Heading level={2}>Recent audits</Heading>
                {trend.length > 1 ? (
                  <Card padding={5}>
                    <VStack gap={2}>
                      <Text type="supporting" color="secondary">
                        Overall score trend (oldest → newest)
                      </Text>
                      <svg
                        viewBox="0 0 260 48"
                        width="100%"
                        height="64"
                        role="img"
                        aria-label={`Score trend: ${trend.map((h) => h.overall).join(", ")}`}
                        preserveAspectRatio="none"
                      >
                        <polyline
                          points={trendPoints}
                          fill="none"
                          stroke="var(--color-data-categorical-blue)"
                          strokeWidth="2.5"
                          strokeLinejoin="round"
                        />
                        {trend.map((h, i) => (
                          <circle
                            key={`${h.at}-${i}`}
                            cx={(i / (trend.length - 1)) * 260}
                            cy={44 - (h.overall / 100) * 40}
                            r="3.5"
                            fill="var(--color-data-categorical-blue)"
                          />
                        ))}
                      </svg>
                    </VStack>
                  </Card>
                ) : null}
                <List hasDividers density="balanced" edge="flush">
                  {history.map((entry, i) => (
                    <ListItem
                      key={`${entry.at}-${i}`}
                      isDisabled={loading}
                      onClick={() => {
                        setUrl(entry.url);
                        void runAudit(entry.url);
                      }}
                      label={<Text weight="medium">{entry.url}</Text>}
                      description={
                        <Text type="supporting" color="secondary">
                          Performance {entry.performance} · Accessibility {entry.accessibility} ·
                          SEO {entry.seo} · {new Date(entry.at).toLocaleString()}
                        </Text>
                      }
                      endContent={
                        <Badge
                          label={entry.overall}
                          variant={
                            entry.overall >= 90
                              ? "success"
                              : entry.overall >= 50
                                ? "warning"
                                : "error"
                          }
                        />
                      }
                    />
                  ))}
                </List>
              </VStack>
            </Section>
          ) : null}

          {/* ---------- How scoring works ---------- */}
          <Section variant="transparent" padding={0}>
            <VStack gap={5}>
              <Heading level={2}>How scoring works</Heading>
              <Grid columns={{ minWidth: 260, max: 3 }} gap={6}>
                <VStack gap={2}>
                  <Heading level={3}>Real checks, no vibes</Heading>
                  <Text color="secondary" as="p">
                    We fetch the live page and inspect its HTML and response headers — timing,
                    compression, alt text, meta tags and more.
                  </Text>
                </VStack>
                <VStack gap={2}>
                  <Heading level={3}>Weighted &amp; traceable</Heading>
                  <Text color="secondary" as="p">
                    Each check is pass, warn or fail, weighted by impact. Category scores are
                    weighted averages; overall is their mean.
                  </Text>
                </VStack>
                <VStack gap={2}>
                  <Heading level={3}>Fixes, not just scores</Heading>
                  <Text color="secondary" as="p">
                    Every failing or warning check ships with a concrete next step you can hand to
                    a developer today.
                  </Text>
                </VStack>
              </Grid>
              <Banner
                status="info"
                title="A lab audit of the delivered HTML"
                description="Pair it with Lighthouse and field data (CrUX) for real-user Core Web Vitals, and manual testing for full WCAG coverage. Colour contrast is not scored: it cannot be computed honestly from static HTML alone."
                container="card"
              />
            </VStack>
          </Section>

          <Divider />
          <HStack gap={4} vAlign="center" justify="between" wrap="wrap">
            <Text type="supporting" color="secondary">
              Built by{" "}
              <Link href="https://abhisekh.vercel.app" isExternalLink>
                Abhisekh Sahoo
              </Link>{" "}
              · Next.js + TypeScript · UI by Meta&apos;s Astryx design system · MIT licensed
            </Text>
            <StackItem>
              <Link
                href="https://github.com/Abhisekh-18/frontend-performance-lab"
                isExternalLink
              >
                Source on GitHub
              </Link>
            </StackItem>
          </HStack>
        </VStack>
      </Layout>
    </AppShell>
  );
}
