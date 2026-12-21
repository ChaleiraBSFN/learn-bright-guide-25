import { test } from "node:test";
import assert from "node:assert/strict";
import { feedbackSummary, type FeedbackRow } from "./contentFeedback.ts";

const row = (r: Partial<FeedbackRow>): FeedbackRow => ({
  id: "x", kind: "rating", tool: "study", topic: "", helpful: true, category: null, message: "", status: "open", created_at: "2026-12-21T10:00:00Z", ...r,
});

test("resumo conta avaliações e avisos abertos", () => {
  const s = feedbackSummary([
    row({ helpful: true }),
    row({ helpful: true }),
    row({ helpful: false, tool: "exercises" }),
    row({ kind: "report", helpful: null, category: "wrong" }),
    row({ kind: "report", helpful: null, category: "other", status: "resolved" }),
  ]);
  assert.equal(s.ratings, 3);
  assert.equal(s.helpfulPct, 67);
  assert.equal(s.openReports, 1);
  assert.equal(s.byTool.study.helpful, 2);
  assert.equal(s.byTool.exercises.notHelpful, 1);
});

test("sem avaliações a porcentagem fica nula", () => {
  assert.equal(feedbackSummary([]).helpfulPct, null);
});
