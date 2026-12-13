import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  CalendarRange,
  Dumbbell,
  ListChecks,
  MessagesSquare,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useFeature } from "@/hooks/useFeature";

interface StudyQuickActionsProps {
  studyEnabled: boolean;
  exercisesEnabled: boolean;
  onSummary: (topic: string) => void;
  onPractice: (topic: string) => void;
  onPlan: (topic: string) => void;
  onChat: (topic: string) => void;
}

type ActionKey = "summary" | "practice" | "plan" | "chat";

interface QuickAction {
  key: ActionKey;
  icon: LucideIcon;
  iconClass: string;
  variant: "hero" | "secondary" | "accent" | "outline";
}

const ACTIONS: QuickAction[] = [
  { key: "summary", icon: ListChecks, iconClass: "bg-primary/15 text-primary", variant: "hero" },
  { key: "practice", icon: Dumbbell, iconClass: "bg-secondary/15 text-secondary", variant: "secondary" },
  { key: "plan", icon: CalendarRange, iconClass: "bg-accent/15 text-accent", variant: "accent" },
  { key: "chat", icon: MessagesSquare, iconClass: "bg-buddy/15 text-buddy", variant: "outline" },
];

export default function StudyQuickActions({
  studyEnabled,
  exercisesEnabled,
  onSummary,
  onPractice,
  onPlan,
  onChat,
}: StudyQuickActionsProps) {
  const { t } = useTranslation();
  const [topic, setTopic] = useState("");
  const cleanTopic = topic.trim();
  const chatVisible = useFeature("chat").visible;
  const handlers = { summary: onSummary, practice: onPractice, plan: onPlan, chat: onChat };
  const actions = ACTIONS.filter((action) =>
    action.key === "summary" ? studyEnabled : action.key === "practice" ? exercisesEnabled : action.key === "chat" ? chatVisible : true,
  );

  return (
    <section className="liquid-glass space-y-5 p-5 sm:p-6" data-testid="study-quick-actions">
      <div className="flex items-start gap-3">
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary">
          <Sparkles className="h-5 w-5" />
        </div>
        <div>
          <h2 className="font-display text-xl font-bold text-foreground">{t("quickActions.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("quickActions.subtitle")}</p>
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="quick-actions-topic">{t("quickActions.topicLabel")}</Label>
        <Input
          id="quick-actions-topic"
          value={topic}
          onChange={(event) => setTopic(event.target.value)}
          placeholder={t("quickActions.placeholder")}
          className="h-12 rounded-full bg-card/60 px-5 backdrop-blur-xl"
          maxLength={180}
        />
        <p className="text-xs text-muted-foreground">{t("quickActions.hint")}</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <article
              key={action.key}
              className="flex min-w-0 flex-col rounded-2xl border border-border/60 bg-card/45 p-4 shadow-sm backdrop-blur-md"
            >
              <div className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl ${action.iconClass}`}>
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold text-foreground">{t(`quickActions.${action.key}Title`)}</h3>
              <p className="mb-4 mt-1 flex-1 text-sm text-muted-foreground">
                {t(`quickActions.${action.key}Desc`)}
              </p>
              <Button
                type="button"
                variant={action.variant}
                className="liquid-btn mt-auto w-full rounded-full"
                disabled={!cleanTopic}
                onClick={() => handlers[action.key](cleanTopic)}
              >
                {t(`quickActions.${action.key}Action`)}
                <ArrowRight className="h-4 w-4" />
              </Button>
            </article>
          );
        })}
      </div>
    </section>
  );
}
