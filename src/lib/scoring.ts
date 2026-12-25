import type { Category, Check, Status } from "./types";

/**
 * Scoring model (documented for transparency):
 * - Every check is pass (1), warn (0.5) or fail (0), weighted 1–3 by impact.
 * - Category score = 100 × Σ(weight × statusValue) / Σ(weight), rounded.
 * - Overall score = mean of the three category scores, rounded.
 * This is a heuristic lab audit from the HTML + response headers — it is
 * not a substitute for Lighthouse field data, but every point is traceable
 * to a named check below.
 */
export const STATUS_VALUE: Record<Status, number> = { pass: 1, warn: 0.5, fail: 0 };

export function categoryScore(checks: Check[], category: Category): number {
  const inCategory = checks.filter((c) => c.category === category);
  const totalWeight = inCategory.reduce((sum, c) => sum + c.weight, 0);
  if (totalWeight === 0) return 100;
  const earned = inCategory.reduce((sum, c) => sum + c.weight * STATUS_VALUE[c.status], 0);
  return Math.round((100 * earned) / totalWeight);
}

export function scoreAll(checks: Check[]) {
  const performance = categoryScore(checks, "performance");
  const accessibility = categoryScore(checks, "accessibility");
  const seo = categoryScore(checks, "seo");
  return {
    performance,
    accessibility,
    seo,
    overall: Math.round((performance + accessibility + seo) / 3),
  };
}

export function grade(score: number): string {
  if (score >= 90) return "Excellent";
  if (score >= 75) return "Good";
  if (score >= 50) return "Needs work";
  return "Poor";
}
