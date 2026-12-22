import { useEffect, useState } from "react";
import { Check, Loader2, UserRound } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { tx } from "@/i18n/tx";
import { cn } from "@/lib/utils";
import { useStudyProfile } from "@/hooks/useStudyProfile";
import { useAuth } from "@/hooks/useAuth";
import { adaptiveExplanation, readScores } from "@/lib/studyPerformance";
import { GOALS, STYLES, resolveComplexity, type Complexity, type Detail, type Explanation, type StudyProfile } from "@/lib/studyProfile";
import { GradePicker } from "./GradePicker";
import { VoicePicker } from "./VoicePicker";

const COMPLEXITY: { id: Complexity; label: string; hint: string }[] = [
  { id: "auto", label: "Automática", hint: "Segue o ano escolar." },
  { id: "simple", label: "Simples", hint: "Botões grandes e só o essencial." },
  { id: "balanced", label: "Equilibrada", hint: "As ferramentas principais, sem excesso." },
  { id: "complete", label: "Completa", hint: "Todas as ferramentas e painéis." },
];
const EXPLANATION: { id: Explanation; label: string }[] = [
  { id: "adaptive", label: "Adaptativa" },
  { id: "basic", label: "Básica" },
  { id: "intermediate", label: "Intermediária" },
  { id: "advanced", label: "Avançada" },
];
const DETAIL: { id: Detail; label: string }[] = [
  { id: "short", label: "Resumida" },
  { id: "normal", label: "Normal" },
  { id: "detailed", label: "Detalhada" },
];
const COMPLEXITY_NAME = { simple: "Simples", balanced: "Equilibrada", complete: "Completa" } as const;

function Options<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: { id: T; label: string; hint?: string }[]; onChange: (v: T) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={value === o.id}
            title={o.hint ? tx(o.hint) : undefined}
            onClick={() => onChange(o.id)}
            className={cn(
              "min-h-10 rounded-full border-2 px-4 text-sm font-medium transition-colors",
              value === o.id ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:border-primary/40",
            )}
          >
            {tx(o.label)}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

/** "Minha experiência de estudos": ano escolar, interface, explicações e quantidade de informação. */
export function StudyExperiencePanel({ onSaved }: { onSaved?: () => void }) {
  const { profile, save } = useStudyProfile();
  const { user } = useAuth();
  const adaptiveNow = adaptiveExplanation(readScores(user?.id));
  const { toast } = useToast();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const goal = GOALS.find((g) => g.id === profile.goal), style = STYLES.find((s) => s.id === profile.style);
  const about = [goal && tx(goal.label), style && tx(style.label), profile.school?.name].filter(Boolean).join(" · ");
  /** As perguntas abrem na própria tela quando ela tem o começo guiado; das outras, abre a home já nelas. */
  const openQuestions = () => { onSaved?.(); navigate(["/chat-buddy", "/settings"].includes(pathname) ? pathname : "/", { state: { welcome: true } }); };
  const [draft, setDraft] = useState<StudyProfile>(profile);
  useEffect(() => setDraft(profile), [profile]);
  const [busy, setBusy] = useState(false);
  const set = (patch: Partial<StudyProfile>) => setDraft((d) => ({ ...d, ...patch }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(profile);

  const submit = async () => {
    setBusy(true);
    const ok = await save(draft);
    setBusy(false);
    toast(ok
      ? { title: tx("Preferências salvas ✅"), description: tx("A Learn Buddy já se adaptou ao seu jeito de estudar.") }
      : { title: tx("Não foi possível salvar"), description: tx("Confira sua conexão e tente de novo."), variant: "destructive" });
    if (ok) onSaved?.();
  };

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm font-semibold">{tx("Ano escolar")}</p>
        <GradePicker value={draft.grade} onChange={(grade) => set({ grade })} />
      </div>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border p-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{tx("Perguntas sobre você")}</p>
          <p className="break-words text-sm text-muted-foreground">{about || tx("Objetivo, jeito de aprender, matérias difíceis, tempo, voz e escola.")}</p>
        </div>
        <Button type="button" variant="outline" onClick={openQuestions} className="min-h-11 gap-2 rounded-full">
          <UserRound className="h-4 w-4" /> {tx(about ? "Refazer perguntas" : "Responder")}
        </Button>
      </div>
      <div className="space-y-2">
        <p className="text-sm font-semibold">{tx("Voz das videoaulas")}</p>
        <VoicePicker value={draft.voice ?? "f"} onChange={(voice) => set({ voice })} />
      </div>
      <Options label={tx("Complexidade da interface")} value={draft.complexity} options={COMPLEXITY} onChange={(complexity) => set({ complexity })} />
      {draft.complexity === "auto" && (
        <p className="-mt-3 text-xs text-muted-foreground">
          {tx("Agora fica: {modo}.").replace("{modo}", tx(COMPLEXITY_NAME[resolveComplexity(draft)]))}
        </p>
      )}
      <Options label={tx("Dificuldade das explicações")} value={draft.explanation} options={EXPLANATION} onChange={(explanation) => set({ explanation })} />
      {draft.explanation === "adaptive" && (
        <p className="-mt-3 text-xs text-muted-foreground">
          {adaptiveNow
            ? tx("Pelos seus últimos exercícios, as explicações estão no nível: {nivel}.").replace("{nivel}", tx(EXPLANATION.find((e) => e.id === adaptiveNow)?.label ?? ""))
            : tx("Depois de 3 listas de exercícios corrigidas, o Buddy ajusta o nível pelo seu desempenho.")}
        </p>
      )}
      <Options label={tx("Quantidade de informações")} value={draft.detail} options={DETAIL} onChange={(detail) => set({ detail })} />
      <p className="text-xs text-muted-foreground">
        {tx("Nenhuma ferramenta fica bloqueada: a interface simples só mostra menos coisas de uma vez.")}
      </p>
      <Button onClick={() => void submit()} disabled={busy || !draft.grade || (!dirty && profile.answered)} className="gap-2">
        {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
        {tx("Salvar preferências")}
      </Button>
    </div>
  );
}
