import { lazy, Suspense, useEffect, useState, type ComponentType } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import {
  BarChart3, BookOpen, CalendarCheck, CalendarDays, Coins, Crown, Download, Egg, GraduationCap, History, LogIn, Map,
  MessageCircle, MessageSquare, PenTool, Settings, Shield, SquarePen, Sun, Timer, Trophy, Users,
} from "lucide-react";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useAuth } from "@/hooks/useAuth";
import { useAdmin } from "@/hooks/useAdmin";
import { useProfile } from "@/hooks/useProfile";
import { useFeature } from "@/hooks/useFeature";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { openAppDownload } from "@/lib/appDownload";
import { supabase } from "@/integrations/supabase/client";
import { UserMenu } from "@/components/UserMenu";
import { CreditsDisplay } from "@/components/CreditsDisplay";
import { LanguageSelector } from "@/components/LanguageSelector";
import { tx } from "@/i18n/tx";
import learnBuddyLogo from "@/assets/learn-buddy-logo.png";

const SupportChat = lazy(() => import("@/components/SupportChat").then((m) => ({ default: m.SupportChat })));

export type MobileMode = "study" | "video" | "exercises" | "plan" | "chat";
export type MobilePanel = "today" | "history" | "account";

export interface RecentEntry {
  id: string;
  type: "study" | "exercise" | "chat";
  topic: string;
  created_at: string;
}

/** Conteúdo completo de um item do histórico (a lista da gaveta só traz título e tipo). */
export async function fetchHistoryContent(id: string) {
  const { data, error } = await supabase.from("user_history").select("id, type, topic, content").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return data as { id: string; type: RecentEntry["type"]; topic: string; content: any };
}

interface MobileDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNewStudy: () => void;
  onMode: (mode: Exclude<MobileMode, "chat">) => void;
  onPanel: (panel: MobilePanel) => void;
  onOpenEntry: (entry: RecentEntry) => void;
}

interface Row {
  key: string;
  icon: ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  tint?: string;
}

/**
 * Gaveta lateral do celular: reúne tudo o que no PC fica no cabeçalho, nas abas e no dock.
 * Trilha, ranking, loja e salas abrem pelos diálogos do FloatingActions (mesmas travas do painel admin).
 */
export const MobileDrawer = ({ open, onOpenChange, onNewStudy, onMode, onPanel, onOpenEntry }: MobileDrawerProps) => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isAdmin } = useAdmin();
  const { profile } = useProfile();
  const { settings: site } = useSiteSettings();
  const chat = useFeature("chat");
  const routine = useFeature("routine");
  const exercises = useFeature("exercises");
  const studyGen = useFeature("studyGen");
  const plan = useFeature("plan");
  const history = useFeature("history");
  const trail = useFeature("trail");
  const ranking = useFeature("ranking");
  const groups = useFeature("groups");
  const community = useFeature("community");
  const shop = useFeature("shop");
  const [recents, setRecents] = useState<RecentEntry[] | null>(null);
  const [isInstalled] = useState(() => window.matchMedia("(display-mode: standalone)").matches);

  useEffect(() => {
    if (!open || !user) return;
    let alive = true;
    supabase
      .from("user_history")
      .select("id, type, topic, created_at")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(15)
      .then(({ data }) => { if (alive) setRecents((data as RecentEntry[]) ?? []); });
    return () => { alive = false; };
  }, [open, user]);

  const close = () => onOpenChange(false);
  const go = (fn: () => void) => () => { close(); fn(); };
  const emit = (name: string) => go(() => window.dispatchEvent(new CustomEvent(name)));

  const main: Row[] = [
    studyGen.visible && { key: "new", icon: SquarePen, label: tx("Novo estudo"), onClick: go(onNewStudy) },
    chat.visible && { key: "chat", icon: MessageCircle, label: t("chatBuddy.title", "Chat Buddy"), onClick: go(chat.guard(() => navigate("/chat-buddy"))) },
  ].filter(Boolean) as Row[];

  const study: Row[] = [
    exercises.visible && { key: "exercises", icon: PenTool, label: t("tabs.exercises"), onClick: go(() => onMode("exercises")) },
    plan.visible && { key: "plan", icon: CalendarDays, label: t("tabs.plan"), onClick: go(() => onMode("plan")) },
    routine.visible && { key: "routine", icon: Timer, label: tx("Rotina de estudo"), onClick: go(routine.guard(() => navigate("/rotina"))) },
    { key: "exams", icon: CalendarCheck, label: tx("Calendário de provas"), onClick: go(() => navigate("/calendario")) },
    { key: "today", icon: Sun, label: tx("Seu dia"), onClick: go(() => onPanel("today")) },
    history.visible && { key: "history", icon: History, label: t("tabs.history"), onClick: go(history.guard(() => onPanel("history"))) },
    { key: "account", icon: BarChart3, label: t("tabs.account", "Conta"), onClick: go(() => onPanel("account")) },
  ].filter(Boolean) as Row[];

  const explore: Row[] = [
    { key: "buddys", icon: Egg, label: tx("Meus Buddys"), onClick: go(() => navigate("/buddys")), tint: "text-fuchsia-400" },
    { key: "pro", icon: Crown, label: "Pro", onClick: go(() => navigate("/pro")), tint: "text-amber-500" },
    { key: "buddy-plan", icon: BookOpen, label: t("buddy.menuItem", "Plano Buddy"), onClick: go(() => navigate("/buddy")) },
    community.visible && { key: "community", icon: MessageSquare, label: t("community.tooltip", "Comunidade"), onClick: go(community.guard(() => navigate("/community"))) },
    groups.visible && { key: "groups", icon: Users, label: t("groups.title", "Grupos de Estudo"), onClick: go(groups.guard(() => window.dispatchEvent(new CustomEvent("open_study_groups")))) },
    { key: "classroom", icon: GraduationCap, label: t("classroom.menuItem", "Sala de Aula"), onClick: go(() => navigate("/classroom")) },
    trail.visible && { key: "trail", icon: Map, label: t("trail.title", "Trilha de Progresso"), onClick: emit("open_progress_trail") },
    ranking.visible && { key: "ranking", icon: Trophy, label: t("ranking.title"), onClick: emit("open_ranking") },
    shop.visible && { key: "shop", icon: Coins, label: t("rewardShop.title", "Mercadinho de créditos"), onClick: emit("open_reward_shop") },
    !isInstalled && { key: "install", icon: Download, label: t("install.downloadApp"), onClick: go(() => openAppDownload(navigate, site)) },
  ].filter(Boolean) as Row[];

  const admin: Row[] = isAdmin
    ? [
        { key: "admin", icon: Shield, label: t("auth.adminPanel"), onClick: go(() => navigate("/admin")) },
        { key: "users", icon: BarChart3, label: t("admin.manageUsers"), onClick: go(() => navigate("/manage-users")) },
        { key: "support", icon: MessageCircle, label: t("support.chatTitle"), onClick: go(() => navigate("/support-admin")) },
      ]
    : [];

  const renderRows = (rows: Row[]) =>
    rows.map(({ key, icon: Icon, label, onClick, tint }) => (
      <button
        key={key}
        type="button"
        onClick={onClick}
        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-[15px] text-foreground transition-colors active:bg-foreground/10"
      >
        <Icon className={`h-[18px] w-[18px] shrink-0 ${tint ?? "text-foreground/70"}`} />
        <span className="truncate">{label}</span>
      </button>
    ));

  const heading = (text: string) => (
    <p className="px-3 pb-1 pt-4 text-xs font-medium text-muted-foreground">{text}</p>
  );

  const displayName = profile?.display_name || user?.email?.split("@")[0] || "";

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent
          side="left"
          className="flex w-[86vw] max-w-[340px] flex-col gap-0 border-r-0 p-0 pt-[env(safe-area-inset-top)] md:hidden"
        >
          <SheetTitle className="sr-only">{tx("Menu")}</SheetTitle>
          <SheetDescription className="sr-only">{tx("Navegação e histórico")}</SheetDescription>
          <div className="flex items-center gap-2.5 px-4 pb-2 pt-4">
            <img src={learnBuddyLogo} alt="" className="h-8 w-8 rounded-xl object-cover" />
            <span className="font-display text-lg font-bold">Learn Buddy</span>
          </div>

          <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-4" aria-label={tx("Menu")}>
            {renderRows(main)}
            {heading(tx("Estudar"))}
            {renderRows(study)}
            {heading(tx("Explorar"))}
            {renderRows(explore)}
            {admin.length > 0 && heading(tx("Administração"))}
            {renderRows(admin)}

            {user && history.visible && (
              <>
                {heading(tx("Recentes"))}
                {recents === null ? (
                  <div className="space-y-2 px-3 py-1">
                    {[0, 1, 2].map((i) => <div key={i} className="h-4 animate-pulse rounded bg-muted" />)}
                  </div>
                ) : recents.length === 0 ? (
                  <p className="px-3 py-1 text-sm text-muted-foreground">{t("history.empty")}</p>
                ) : (
                  recents.map((entry) => (
                    <button
                      key={entry.id}
                      type="button"
                      onClick={go(() => onOpenEntry(entry))}
                      className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left text-sm text-foreground/90 transition-colors active:bg-foreground/10"
                    >
                      {entry.type === "chat" ? (
                        <MessageCircle className="h-4 w-4 shrink-0 text-muted-foreground" />
                      ) : entry.type === "exercise" ? (
                        <PenTool className="h-4 w-4 shrink-0 text-muted-foreground" />
                      ) : (
                        <BookOpen className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <span className="truncate">{entry.topic || tx("Sem título")}</span>
                    </button>
                  ))
                )}
              </>
            )}
          </nav>

          <div className="border-t border-foreground/10 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            {user ? (
              <div className="flex items-center gap-2">
                <UserMenu />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{displayName}</p>
                  <button type="button" onClick={go(() => navigate("/settings"))} className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                    <Settings className="h-3 w-3" />{t("settings.title")}
                  </button>
                </div>
                <CreditsDisplay />
              </div>
            ) : (
              <button
                type="button"
                onClick={go(() => navigate("/auth"))}
                className="flex w-full items-center justify-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm font-semibold text-background"
              >
                <LogIn className="h-4 w-4" />{t("auth.login")}
              </button>
            )}
            <div className="mt-3 flex items-center gap-2">
              <LanguageSelector />
              <Suspense fallback={null}><SupportChat /></Suspense>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
              <Link to="/privacy" onClick={close}>{t("footer.privacy", "Política de Privacidade")}</Link>
              <Link to="/terms" onClick={close}>{t("footer.terms", "Termos de Uso")}</Link>
              <Link to="/about" onClick={close}>{tx("Sobre nós")}</Link>
            </div>
            <p className="mt-2 text-[11px] text-muted-foreground">{tx("Desenvolvimento: Equipe de Desenvolvimento da Learn Buddy")} · {tx("CEO: Marcelo Macedo")}</p>
          </div>
        </SheetContent>
      </Sheet>
      {chat.dialog}{routine.dialog}{history.dialog}{groups.dialog}{community.dialog}
    </>
  );
};
