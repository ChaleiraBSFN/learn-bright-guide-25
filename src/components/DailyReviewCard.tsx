import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Brain, Flame, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { dueReviews, studyStreak, type HistoryEntry } from "@/lib/spacedReview";

interface Props { onReview: (tema: string) => void }

export default function DailyReviewCard({ onReview }: Props) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { data } = useQuery({
    queryKey: ["daily-review", user?.id],
    enabled: !!user,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      if (!user) return [];
      const since = new Date(Date.now() - 40 * 86400000).toISOString();
      const { data, error } = await supabase.from("user_history").select("topic, created_at")
        .eq("user_id", user.id).eq("type", "study").gte("created_at", since).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return (data ?? []) as HistoryEntry[];
    },
  });
  if (!user || !data || data.length === 0) return null;
  const due = dueReviews(data);
  const streak = studyStreak(data);
  if (due.length === 0 && streak === 0) return null;
  return (
    <section className="mb-6 space-y-3 border-y border-border py-5" data-testid="daily-review">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-primary/15"><Brain className="h-6 w-6 text-primary" /></div>
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-primary">{t("dailyReview.title")}</p>
            <p className="text-sm text-muted-foreground">{due.length > 0 ? t("dailyReview.subtitle") : t("dailyReview.allDone")}</p>
          </div>
        </div>
        {streak > 0 && <span className="inline-flex items-center gap-1 rounded-full bg-accent/15 px-3 py-1 text-sm font-bold text-accent"><Flame className="h-4 w-4" />{t("dailyReview.streak", { count: streak })}</span>}
      </div>
      {due.length > 0 && <ul className="grid gap-2 sm:grid-cols-2">
        {due.map(item => (
          <li key={item.topic} className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-background/40 p-3">
            <div className="min-w-0 flex-1"><p className="truncate font-bold">{item.topic}</p><p className="text-xs text-muted-foreground">{t("dailyReview.studiedAgo", { count: item.days })}</p></div>
            <Button size="sm" variant="outline" className="shrink-0 rounded-full" onClick={() => onReview(item.topic)}><RotateCcw className="h-4 w-4" />{t("dailyReview.review")}</Button>
          </li>
        ))}
      </ul>}
    </section>
  );
}
