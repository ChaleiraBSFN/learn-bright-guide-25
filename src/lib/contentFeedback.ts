/** Avaliações e avisos de erro dos conteúdos gerados (tabela public.content_feedback). */
export const FEEDBACK_TOOLS = ["study", "exercises", "plan"] as const;
export type FeedbackTool = (typeof FEEDBACK_TOOLS)[number];

export const FEEDBACK_CATEGORIES = ["wrong", "confusing", "incomplete", "other"] as const;
export type FeedbackCategory = (typeof FEEDBACK_CATEGORIES)[number];

export const MAX_FEEDBACK_MESSAGE = 1000;

export interface FeedbackRow {
  id: string;
  kind: "rating" | "report";
  tool: FeedbackTool;
  topic: string;
  helpful: boolean | null;
  category: FeedbackCategory | null;
  message: string;
  status: "open" | "resolved";
  created_at: string;
}

/** Números do painel admin: quantas avaliações, % de "ajudou" e avisos ainda abertos. */
export function feedbackSummary(rows: FeedbackRow[]) {
  const byTool = Object.fromEntries(FEEDBACK_TOOLS.map((t) => [t, { helpful: 0, notHelpful: 0, reports: 0 }])) as Record<
    FeedbackTool,
    { helpful: number; notHelpful: number; reports: number }
  >;
  let helpful = 0;
  let ratings = 0;
  let openReports = 0;
  for (const r of rows) {
    const bucket = byTool[r.tool];
    if (r.kind === "rating" && r.helpful !== null) {
      ratings++;
      if (r.helpful) helpful++;
      if (bucket) bucket[r.helpful ? "helpful" : "notHelpful"]++;
    } else if (r.kind === "report") {
      if (bucket) bucket.reports++;
      if (r.status === "open") openReports++;
    }
  }
  return { ratings, helpfulPct: ratings ? Math.round((helpful / ratings) * 100) : null, openReports, byTool };
}
