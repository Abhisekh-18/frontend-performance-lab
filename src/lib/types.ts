export type Category = "performance" | "accessibility" | "seo";
export type Status = "pass" | "warn" | "fail";

export interface Check {
  id: string;
  category: Category;
  title: string;
  status: Status;
  /** Relative importance within its category (1 = minor, 3 = critical). */
  weight: 1 | 2 | 3;
  /** What we actually observed on the page. */
  detail: string;
  /** Concrete next step. For passes this explains why it matters. */
  fix: string;
}

export interface AuditResult {
  url: string;
  finalUrl: string;
  fetchedAt: string;
  statusCode: number;
  timing: { ttfbMs: number; totalMs: number; redirects: number };
  htmlBytes: number;
  scores: { overall: number; performance: number; accessibility: number; seo: number };
  counts: Record<Status, number>;
  meta: { title: string | null; description: string | null };
  checks: Check[];
}

export interface AuditError {
  error: string;
}
