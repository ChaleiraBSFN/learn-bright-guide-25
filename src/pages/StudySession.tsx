import { prettyMath } from "@/lib/prettyMath";
import { figureToText, type QuestionFigure as QuestionFigureData } from "@/lib/questionFigure";
import { QuestionFigure } from "@/components/session/QuestionFigure";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowLeft, CheckCircle2, ChevronDown, Flame, Lightbulb, Loader2, Pause, Play, Plus, RotateCcw,
  Send, Settings2, SkipForward, Sparkles, Trophy, XCircle, Zap,
  Crown,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { SEO } from "@/components/SEO";
import { useToast } from "@/hooks/use-toast";
import { TimerRing } from "@/components/routine/TimerRing";
import { RoutineSetupDialog } from "@/components/routine/RoutineSetupDialog";
import { PhotoStudyCard } from "@/components/routine/PhotoStudyCard";
import { photoQuestionFor, photoReferences, type PhotoAnalysis, type PhotoMode } from "@/lib/photoStudy";
import { useStudyRoutine } from "@/hooks/useStudyRoutine";
import { appendLog, dayKey } from "@/lib/studyRoutine";
import { evaluateAnswer, fetchQuestion, prefetchFirstQuestion, warmQuestion, type SessionEvaluation } from "@/lib/studySessionApi";
import { tx } from "@/i18n/tx";
import { trackMission } from "@/lib/missions";
import { useSubscription } from "@/hooks/useSubscription";
import { useBuddys } from "@/hooks/useBuddys";
import { activePerks, familyFor, finishBonus, finishSession, scoreAnswer, MIN_SESSION, nextTier, speciesById, stageOf, tierFor, type StudyResult, type Tier, type TierKey } from "@/lib/buddys";
import { finishServerSession, startServerSession, type MasteryGain } from "@/lib/buddysServer";
import { masteryOf } from "@/lib/buddyMastery";
import { BuddyArt, EggArt } from "@/components/buddys/BuddyArt";
import { HatchDialog } from "@/components/buddys/HatchDialog";

const EXAM_TOTAL = 10;

type Phase = "ready" | "running" | "paused" | "finished";

interface QA {
  pergunta: string;
  dica: string;
  figura?: QuestionFigureData | null;
  resposta?: string;
  avaliacao?: SessionEvaluation;
}

const fmt = (s: number) => {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(2, "0");
  const ss = String(sec).padStart(2, "0");
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};

const StudySession = () => {
  const navigate = useNavigate();
  const [params, setSearchParams] = useSearchParams();
  // Modo prova: 10 perguntas seguidas, sem espera, nota no fim.
  const [examMode] = useState(() => params.get("prova") === "1");
  const { i18n } = useTranslation();
  const { toast } = useToast();
  const reduceMotion = useReducedMotion();
  const { routine, streak } = useStudyRoutine();
  const { isBuddy } = useSubscription();
  const { uid: buddyUid, state: buddys } = useBuddys();
  const [buddyResult, setBuddyResult] = useState<StudyResult | null>(null);
  const [sessionEgg, setSessionEgg] = useState<{ tier: Tier | null; minutes: number } | null>(null);
  const creditedRef = useRef(0); // minutos desta sessão já entregues ao companheiro (evita contar 2x ao estender)
  const hatchedTierRef = useRef<TierKey | null>(null); // ovo que esta sessão já chocou
  // Conta logada: o servidor cronometra a sessão, choca o ovo e soma a maestria.
  const serverSessionRef = useRef<Promise<string | null> | null>(null);
  const [masteryGain, setMasteryGain] = useState<MasteryGain | null>(null);
  // Benefícios do companheiro (valem só no jogo de estudo local)
  const perks = useMemo(() => activePerks(buddys), [buddys]);
  const [hintsUsed, setHintsUsed] = useState(0); // dicas abertas nesta sessão
  const [hintFreeFor, setHintFreeFor] = useState<Record<number, boolean>>({}); // pergunta -> dica foi grátis
  const [bonusXp, setBonusXp] = useState(0);
  const [comboSavesUsed, setComboSavesUsed] = useState(0); // erros desta sessão que o Buddy perdoou no combo
  const finishGrantedRef = useRef(false); // bônus de fim de sessão já entregue

  // Estudo por foto: o tema e as perguntas vêm da foto que o aluno mandou.
  const [photo, setPhoto] = useState<{ analysis: PhotoAnalysis; mode: PhotoMode } | null>(null);
  const photoStartRef = useRef(false);
  const topic = photo?.analysis.tema || params.get("tema") || routine?.topic || "";
  const totalMinutes = examMode ? 15 : Number(params.get("min")) || routine?.minutes || 25;
  const level = routine?.level || "medio";
  const questionEvery = routine?.questionEvery || 5;

  const [setupOpen, setSetupOpen] = useState(!topic);
  const [phase, setPhase] = useState<Phase>("ready");
  const [durationSec, setDurationSec] = useState(totalMinutes * 60);
  const [elapsed, setElapsed] = useState(0); // segundos inteiros decorridos
  const runStartRef = useRef<number | null>(null); // timestamp do último "play"
  const elapsedBeforeRef = useRef(0);

  // Ao salvar a rotina pelo botão de ajustes, a sessão que ainda não começou passa a usar o novo tema e tempo.
  const routineStamp = routine ? `${routine.topic}|${routine.minutes}|${routine.level}|${routine.questionEvery}` : "";
  const lastStampRef = useRef(routineStamp);
  useEffect(() => {
    if (routineStamp === lastStampRef.current) return;
    lastStampRef.current = routineStamp;
    if (!routine || phase !== "ready") return;
    setPhoto(null);
    setSearchParams((p) => { p.delete("tema"); p.delete("min"); return p; }, { replace: true });
    setDurationSec(routine.minutes * 60);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routineStamp]);

  const [items, setItems] = useState<QA[]>([]);
  const [answer, setAnswer] = useState("");
  const [loadingQ, setLoadingQ] = useState(false);
  const [evaluating, setEvaluating] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [pendingNext, setPendingNext] = useState<{ pergunta: string; dica: string; figura?: QuestionFigureData | null } | null>(null);
  const [nextAt, setNextAt] = useState<number | null>(null); // em segundos decorridos
  const [xp, setXp] = useState(0);
  const [combo, setCombo] = useState(0);
  const [burst, setBurst] = useState<{ id: number; text: string; good: boolean } | null>(null);
  const savedRef = useRef(false);
  const answerRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => setDurationSec(totalMinutes * 60), [totalMinutes]);

  const current = items[items.length - 1];
  const answeredCount = items.filter((q) => q.avaliacao).length;
  const correctCount = items.filter((q) => q.avaliacao?.correta).length;
  const remaining = Math.max(0, durationSec - elapsed);

  // ---------- Cronômetro (baseado em timestamp: não atrasa em abas em segundo plano) ----------
  useEffect(() => {
    if (phase !== "running") return;
    let last = -1;
    const tick = () => {
      if (runStartRef.current == null) return;
      const secs = Math.floor(elapsedBeforeRef.current + (Date.now() - runStartRef.current) / 1000);
      if (secs !== last) {
        last = secs;
        setElapsed(secs);
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase === "running" && elapsed >= durationSec) finish();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed, durationSec, phase]);

  useEffect(() => {
    const base = "Learn Buddy";
    document.title = phase === "running" ? `⏱ ${fmt(remaining)} · ${topic}` : base;
    return () => { document.title = base; };
  }, [phase, remaining, topic]);

  // Chegou a hora da próxima pergunta
  useEffect(() => {
    if (phase !== "running" || nextAt == null || !pendingNext) return;
    if (elapsed >= nextAt) releaseNext();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [elapsed, nextAt, pendingNext, phase]);

  const baseParams = useCallback(
    () => ({
      tema: topic,
      materia: photo ? photo.analysis.materia : params.get("tema") ? "" : routine?.subject || "",
      nivel: level,
      idioma: i18n.language,
      anteriores: items.map((q) => q.pergunta).slice(-12),
      numero: items.length + 1,
      referencias: photo ? photoReferences(photo.analysis.perguntas) : undefined,
    }),
    [topic, level, i18n.language, items, photo],
  );

  // Pergunta nº `numero`: no modo "replicar" vem direto da foto; depois (ou no modo "novas") a IA cria
  // perguntas novas no estilo das da foto.
  const nextQuestion = (numero: number, anteriores: string[]) => {
    const fromPhoto = photo && photoQuestionFor(photo.mode, photo.analysis.perguntas, numero);
    if (fromPhoto) return Promise.resolve({ pergunta: fromPhoto.enunciado, dica: fromPhoto.dica, figura: null });
    return fetchQuestion({ ...baseParams(), numero, anteriores });
  };

  // Já deixa a 1ª pergunta sendo gerada enquanto o aluno lê a tela inicial.
  useEffect(() => {
    if (phase === "ready" && topic && !photo) prefetchFirstQuestion({ tema: topic, nivel: level, idioma: i18n.language, anteriores: [], numero: 1 });
  }, [phase, topic, level, i18n.language]);

  // Assim que uma pergunta aparece, a seguinte já começa a ser gerada.
  useEffect(() => {
    const last = items[items.length - 1];
    if (phase !== "running" || !topic || !last || last.resposta) return;
    if (photo && photoQuestionFor(photo.mode, photo.analysis.perguntas, items.length + 1)) return; // a próxima já está na foto
    warmQuestion(baseParams());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length, phase]);

  const loadFirstQuestion = async () => {
    setLoadingQ(true);
    try {
      const q = await nextQuestion(1, []);
      setItems([{ pergunta: q.pergunta, dica: q.dica, figura: q.figura }]);
      setTimeout(() => answerRef.current?.focus(), 150);
    } catch (e: any) {
      toast({ title: tx("Ops"), description: e.message, variant: "destructive" });
    } finally {
      setLoadingQ(false);
    }
  };

  const start = () => {
    if (!topic) { setSetupOpen(true); return; }
    savedRef.current = false;
    elapsedBeforeRef.current = 0;
    creditedRef.current = 0;
    hatchedTierRef.current = null;
    setMasteryGain(null);
    serverSessionRef.current = buddyUid ? startServerSession().catch(() => null) : null;
    runStartRef.current = Date.now();
    setElapsed(0);
    setItems([]);
    setXp(0);
    setHintsUsed(0);
    setHintFreeFor({});
    setBonusXp(0);
    setComboSavesUsed(0);
    finishGrantedRef.current = false;
    setCombo(0);
    setPendingNext(null);
    setNextAt(null);
    setPhase("running");
    loadFirstQuestion();
  };

  // Ao escolher como estudar a foto, a sessão começa assim que o novo tema estiver valendo.
  const startFromPhoto = (analysis: PhotoAnalysis, mode: PhotoMode) => {
    photoStartRef.current = true;
    setSetupOpen(false);
    setPhoto({ analysis, mode });
  };
  useEffect(() => {
    if (!photo || !photoStartRef.current || phase !== "ready") return;
    photoStartRef.current = false;
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [photo]);

  const pause = () => {
    if (runStartRef.current != null) elapsedBeforeRef.current += (Date.now() - runStartRef.current) / 1000;
    runStartRef.current = null;
    setPhase("paused");
  };

  const resume = () => {
    runStartRef.current = Date.now();
    setPhase("running");
  };

  const finish = useCallback(() => {
    if (runStartRef.current != null) elapsedBeforeRef.current += (Date.now() - runStartRef.current) / 1000;
    runStartRef.current = null;
    setPhase("finished");
  }, []);

  // Salva a sessão no histórico local uma única vez
  useEffect(() => {
    if (phase !== "finished" || savedRef.current) return;
    savedRef.current = true;
    const minutes = Math.max(1, Math.round(elapsedBeforeRef.current / 60));
    // Bônus do Buddy por terminar a sessão (uma vez por sessão, mesmo se ela for estendida)
    const fin = finishGrantedRef.current ? 0 : finishBonus(perks, answeredCount);
    if (fin > 0) {
      finishGrantedRef.current = true;
      setXp((x) => x + fin);
      setBonusXp((b) => b + fin);
    }
    appendLog({ date: dayKey(), topic, minutes, questions: answeredCount, correct: correctCount, xp: xp + fin + minutes });
    trackMission("session");
    // Buddys: o tempo total da sessão escolhe o ovo; os minutos novos viram XP do companheiro
    const sessionMinutes = Math.floor(elapsedBeforeRef.current / 60);
    const subjectOrTopic = `${routine?.subject || ""} ${topic}`;
    setSessionEgg({ tier: tierFor(sessionMinutes), minutes: sessionMinutes });
    const show = (res: StudyResult) => {
      creditedRef.current += res.counted;
      if (res.tier) hatchedTierRef.current = res.tier.key;
      if (res.hatched || res.evolved) setBuddyResult(res);
      else if (res.maxed) toast({ title: tx("Coleção completa para esse ovo!"), description: tx("Você já tem 3 cópias de todos os Buddys possíveis. Os minutos viraram XP para o seu companheiro.") });
    };
    const local = () => show(finishSession(buddyUid, {
      xpMinutes: sessionMinutes - creditedRef.current,
      sessionMinutes,
      subjectOrTopic,
      pro: isBuddy,
      alreadyTier: hatchedTierRef.current,
    }));
    const pending = serverSessionRef.current;
    if (!buddyUid || !pending) { local(); return; }
    void (async () => {
      const sid = await pending;
      if (!sid) { local(); return; }
      try {
        const out = await finishServerSession(buddyUid, sid, { minutes: sessionMinutes, correct: correctCount, family: familyFor(subjectOrTopic) });
        if (out.closed) {
          toast({ title: tx("Sessão aberta em outra aba"), description: tx("Só a sessão mais recente conta para os Buddys. Esta não foi somada.") });
          return;
        }
        show(out.result);
        if (out.mastery) {
          setMasteryGain((g) => (g && g.speciesId === out.mastery!.speciesId ? { ...out.mastery!, before: g.before, gained: g.gained + out.mastery!.gained } : out.mastery));
          const sp = speciesById(out.mastery.speciesId);
          const lvBefore = sp ? masteryOf(sp, out.mastery.before).level : 0;
          const lvAfter = sp ? masteryOf(sp, out.mastery.after) : null;
          if (sp && lvAfter && lvAfter.level > lvBefore && lvAfter.current) {
            toast({
              title: tx("Maestria: {nome} chegou a {nivel}!").replace("{nome}", sp.name).replace("{nivel}", tx(lvAfter.current.name)),
              description: tx("Prêmio desbloqueado: {premio}").replace("{premio}", tx(lvAfter.current.reward.text).replace("{nome}", sp.name)),
            });
          }
        }
      } catch {
        toast({ title: tx("Sem conexão com o servidor"), description: tx("Seu Buddy foi salvo só neste aparelho e esta sessão não conta para o ranking.") });
        local();
      }
    })();
  }, [phase, topic, answeredCount, correctCount, xp, buddyUid, isBuddy, routine?.subject]);

  const addTime = (min: number) => {
    setDurationSec((d) => d + min * 60);
    savedRef.current = false;
    if (phase === "finished") {
      runStartRef.current = Date.now();
      setPhase("running");
      if (pendingNext) releaseNext();
    }
  };

  const releaseNext = () => {
    if (!pendingNext) return;
    setItems((list) => [...list, { pergunta: pendingNext.pergunta, dica: pendingNext.dica, figura: pendingNext.figura }]);
    setPendingNext(null);
    setNextAt(null);
    setAnswer("");
    setShowHint(false);
    setTimeout(() => answerRef.current?.focus(), 150);
  };

  const submit = async () => {
    if (!current || current.resposta || evaluating) return;
    const resposta = answer.trim();
    if (!resposta) { answerRef.current?.focus(); return; }
    const idx = items.length - 1;
    // A resposta fica registrada na hora; a correção chega em segundo plano.
    setItems((list) => list.map((q, i) => (i === idx ? { ...q, resposta } : q)));
    trackMission("answer");
    setAnswer("");
    const interval = questionEvery * 60;
    const checkpoint = Math.ceil((elapsed + 1) / interval) * interval;
    setNextAt(examMode ? elapsed : checkpoint < durationSec ? checkpoint : elapsed + 20);
    if (examMode && idx + 1 >= EXAM_TOTAL) finish();
    // A próxima pergunta (já aquecida quando esta apareceu) fica pronta em paralelo.
    nextQuestion(items.length + 1, items.map((q) => q.pergunta).slice(-12))
      .catch(() => null)
      .then((q) => {
        if (q) setPendingNext({ pergunta: q.pergunta, dica: q.dica, figura: q.figura });
        else toast({ title: tx("Ops"), description: tx("Não consegui preparar a próxima pergunta agora. Finalize ou recomece a sessão."), variant: "destructive" });
      });
    try {
      const ev = await evaluateAnswer(
        { ...baseParams(), numero: idx + 1, pergunta: current.pergunta + figureToText(current.figura), resposta },
        { withNext: false },
      );
      const { extra, gained, combo: newCombo, saved } = scoreAnswer({
        nota: ev.nota, correta: ev.correta, combo, savesUsed: comboSavesUsed, hintPaid: showHint && !hintFreeFor[idx], perks,
      });
      if (saved) {
        setComboSavesUsed((n) => n + 1);
        toast({ title: tx("Seu Buddy segurou o combo!"), description: tx("Esse erro não zerou seus acertos seguidos.") });
      }
      setCombo(newCombo);
      setXp((x) => x + gained);
      setBonusXp((b) => b + extra);
      setBurst({ id: Date.now(), text: extra > 0 ? `+${gained} XP (+${extra} Buddy)` : `+${gained} XP`, good: ev.correta });
      setItems((list) => list.map((q, i) => (i === idx ? { ...q, avaliacao: ev } : q)));
    } catch (e: any) {
      toast({ title: tx("Não consegui corrigir esta resposta"), description: e.message, variant: "destructive" });
    }
  };
  // "Salvar e começar agora" chega com ?start=1: inicia sozinho
  useEffect(() => {
    if (params.get("start") !== "1" || !topic || phase !== "ready") return;
    const rest = new URLSearchParams(params);
    rest.delete("start"); // mantém tema/min do desafio
    setSearchParams(rest, { replace: true });
    start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, topic, phase]);

  const progress = durationSec ? elapsed / durationSec : 0;
  const nextIn = nextAt != null ? Math.max(0, nextAt - elapsed) : null;
  const accuracy = answeredCount ? Math.round((correctCount / answeredCount) * 100) : 0;
  const graded = items.filter((q) => q.avaliacao);
  const gradedCount = graded.length;
  const examScore = gradedCount ? graded.reduce((s, q) => s + (q.avaliacao?.nota ?? 0), 0) / gradedCount : 0;

  const sublabel = useMemo(() => {
    if (phase === "paused") return "pausado";
    if (phase === "ready") return `${totalMinutes} min de foco`;
    if (phase === "finished") return "sessão concluída";
    return "restantes";
  }, [phase, totalMinutes]);

  return (
    <div className="relative min-h-svh overflow-hidden bg-background">
      <SEO title={tx("Rotina de estudo — Learn Buddy")} description="Sessão de estudo com cronômetro e perguntas da IA." path="/rotina" />
      <div aria-hidden="true" className="hero-aurora opacity-70" />

      <header className="relative z-10 mx-auto flex max-w-5xl items-center gap-3 px-4 py-4">
        <Button variant="ghost" size="icon" onClick={() => navigate("/")} aria-label={tx("Voltar")}>
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">{tx("Rotina de estudo")}</p>
          <h1 className="truncate font-display text-lg font-bold sm:text-xl">{topic || "Escolha um tema"}</h1>
        </div>
        <div className="flex items-center gap-1.5 rounded-full border border-accent/40 bg-accent/10 px-3 py-1.5 text-sm font-bold text-accent" title={tx("Dias seguidos cumprindo a rotina")}>
          <Flame className="h-4 w-4" /> {streak}
        </div>
        <Button variant="ghost" size="icon" onClick={() => setSetupOpen(true)} aria-label={tx("Editar rotina")} disabled={phase === "running"}>
          <Settings2 className="h-5 w-5" />
        </Button>
      </header>

      <main className="relative z-10 mx-auto grid max-w-5xl gap-6 px-4 pb-16 lg:grid-cols-[minmax(0,340px)_1fr] lg:items-start">
        {/* Coluna do cronômetro */}
        <section className="liquid-glass flex flex-col items-center gap-5 p-6 lg:sticky lg:top-6">
          <TimerRing
            progress={progress}
            label={fmt(phase === "ready" ? durationSec : remaining)}
            sublabel={sublabel}
            running={phase === "running"}
            size={250}
          />

          {phase !== "finished" && <NestChip buddys={buddys} minutes={phase === "ready" ? Math.round(durationSec / 60) : Math.floor(elapsed / 60)} planned={phase === "ready"} />}

          <div className="flex items-center gap-2">
            {phase === "ready" && (
              <Button variant="hero" size="lg" onClick={start} className="gap-2 rounded-full px-8">
                <Play className="h-5 w-5" /> {tx("Começar")}
              </Button>
            )}
            {phase === "running" && (
              <>
                <Button variant="outline" size="lg" onClick={pause} className="gap-2 rounded-full">
                  <Pause className="h-5 w-5" /> {tx("Pausar")}
                </Button>
                <Button variant="ghost" size="lg" onClick={finish} className="rounded-full text-muted-foreground">
                  {tx("Encerrar")}
                </Button>
              </>
            )}
            {phase === "paused" && (
              <>
                <Button variant="hero" size="lg" onClick={resume} className="gap-2 rounded-full">
                  <Play className="h-5 w-5" /> {tx("Continuar")}
                </Button>
                <Button variant="ghost" size="lg" onClick={finish} className="rounded-full text-muted-foreground">
                  {tx("Encerrar")}
                </Button>
              </>
            )}
          </div>

          {phase !== "ready" && (
            <div className="grid w-full grid-cols-3 gap-2 text-center">
              <Stat icon={<Zap className="h-4 w-4 text-accent" />} value={xp} label="XP" />
              <Stat icon={<CheckCircle2 className="h-4 w-4 text-secondary" />} value={`${correctCount}/${answeredCount}`} label="acertos" />
              <Stat icon={<Flame className={`h-4 w-4 ${combo >= 2 ? "text-accent" : "text-muted-foreground"}`} />} value={`x${combo}`} label="combo" />
            </div>
          )}

          {phase === "running" && nextIn != null && (
            <div className="w-full rounded-2xl border border-primary/30 bg-primary/10 p-3 text-center">
              <p className="text-xs text-muted-foreground">{tx("Próxima pergunta em")}</p>
              <p className="font-display text-2xl font-bold tabular-nums text-primary">{fmt(nextIn)}</p>
              <p className="mb-2 text-xs text-muted-foreground">{tx("Use esse tempo para revisar o tema 📚")}</p>
              <Button size="sm" variant="outline" onClick={releaseNext} disabled={!pendingNext} className="gap-1.5 rounded-full">
                {pendingNext ? <><SkipForward className="h-4 w-4" /> {tx("Quero agora")}</> : <><Loader2 className="h-4 w-4 animate-spin" /> {tx("Preparando…")}</>}
              </Button>
            </div>
          )}
        </section>

        {/* Coluna das perguntas */}
        <section className="min-w-0 space-y-4">
          {phase === "ready" && (
            <div className="liquid-glass space-y-4 p-6 sm:p-8">
              <Sparkles className="h-8 w-8 text-primary" />
              <h2 className="font-display text-2xl font-bold sm:text-3xl">{tx("Pronto para focar?")}</h2>
              <ul className="space-y-2 text-sm text-muted-foreground sm:text-base">
                <li>⏱️ <strong className="text-foreground">{totalMinutes} minutos</strong> {tx("de estudo sobre")} <strong className="text-foreground">{topic || "…"}</strong></li>
                <li>{tx("❓ Uma pergunta nova a cada")} <strong className="text-foreground">{questionEvery} min</strong>{tx(", cada vez um pouco mais difícil")}</li>
                <li>{tx("🧠 O Buddy corrige sua resposta na hora e explica o que faltou")}</li>
                <li>{tx("🔥 Acertos seguidos viram combo e valem mais XP")}</li>
              </ul>
              {!topic && (
                <Button variant="outline" onClick={() => setSetupOpen(true)}>{tx("Definir tema e rotina")}</Button>
              )}
            </div>
          )}
          {phase === "ready" && !examMode && (
            <PhotoStudyCard level={level} language={i18n.language} onStart={startFromPhoto} />
          )}

          {phase !== "ready" && (
            <>
              <AnimatePresence initial={false}>
                {items.slice(0, -1).reverse().slice(0, 4).map((q, i) => (
                  <PastQuestion key={items.length - 2 - i} index={items.length - 1 - i} qa={q} />
                ))}
              </AnimatePresence>

              {loadingQ && !current && (
                <div className="liquid-glass p-6">
                  <ThinkingBuddy first />
                </div>
              )}

              {current && (
                <motion.article
                  key={items.length}
                  initial={reduceMotion ? false : { opacity: 0, y: 16, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  className="liquid-glass relative space-y-4 p-5 sm:p-7"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-primary/15 px-3 py-1 text-xs font-bold text-primary">{tx("Pergunta")} {items.length}{examMode ? `/${EXAM_TOTAL}` : ""}</span>
                    {current.dica && !current.resposta && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!showHint && hintFreeFor[items.length - 1] === undefined) {
                            const free = hintsUsed < perks.freeHints;
                            setHintFreeFor((m) => ({ ...m, [items.length - 1]: free }));
                            setHintsUsed((n) => n + 1);
                          }
                          setShowHint((s) => !s);
                        }}
                        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-accent hover:bg-accent/10"
                      >
                        <Lightbulb className="h-3.5 w-3.5" /> {showHint ? tx("Esconder dica") : hintFreeFor[items.length - 1] ?? hintsUsed < perks.freeHints ? tx("Dica grátis ({n})").replace("{n}", String(Math.max(0, perks.freeHints - hintsUsed))) : tx("Dica (−2 XP)")}
                      </button>
                    )}
                  </div>
                  <h2 className="font-display text-xl font-bold leading-snug sm:text-2xl">{prettyMath(current.pergunta)}</h2>
                {current.figura && <QuestionFigure figura={current.figura} />}
                  {showHint && current.dica && !current.resposta && (
                    <p className="rounded-xl bg-accent/10 px-3 py-2 text-sm text-foreground">💡 {current.dica}</p>
                  )}

                  {current.resposta && !current.avaliacao ? (
                    <div className="space-y-3">
                      <p className="rounded-xl bg-background/60 px-3 py-2 text-sm text-muted-foreground ring-1 ring-foreground/10">{current.resposta}</p>
                      <ThinkingBuddy />
                      <p className="text-xs text-muted-foreground">{tx("Pode seguir: a correção aparece aqui e no histórico assim que ficar pronta.")}</p>
                    </div>
                  ) : !current.avaliacao ? (
                    <div className="space-y-3">
                      <Textarea
                        ref={answerRef}
                        value={answer}
                        onChange={(e) => setAnswer(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
                        }}
                        placeholder={tx("Escreva sua resposta com suas palavras…")}
                        className="min-h-[120px] resize-y rounded-xl bg-background/60 text-base"
                        disabled={evaluating || phase !== "running"}
                        maxLength={3000}
                      />
                      <div className="flex items-center justify-between gap-2">
                        <span className="hidden text-xs text-muted-foreground sm:inline">{tx("Ctrl + Enter para enviar")}</span>
                        <Button onClick={submit} disabled={evaluating || !answer.trim() || phase !== "running"} variant="hero" className="ml-auto gap-2 rounded-full">
                          {evaluating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                          {evaluating ? "Analisando…" : "Enviar resposta"}
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <Feedback qa={current} />
                  )}

                  <AnimatePresence>
                    {burst && (
                      <motion.div
                        key={burst.id}
                        initial={{ opacity: 0, y: 10, scale: 0.6 }}
                        animate={{ opacity: 1, y: -30, scale: 1.1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.7, ease: "easeOut" }}
                        onAnimationComplete={() => setTimeout(() => setBurst(null), 500)}
                        className={`pointer-events-none absolute right-6 top-4 font-display text-2xl font-black ${burst.good ? "text-secondary" : "text-accent"}`}
                      >
                        {burst.text}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.article>
              )}
            </>
          )}

          {phase === "finished" && (
            <motion.div
              initial={reduceMotion ? false : { opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              className="liquid-glass space-y-5 p-6 text-center sm:p-8"
            >
              <Trophy className="mx-auto h-12 w-12 text-accent" />
              <h2 className="font-display text-3xl font-bold">{tx(examMode ? "Prova concluída! 📝" : "Sessão concluída! 🎉")}</h2>
              {examMode && (
                <div className="tint-card mx-auto max-w-xs p-5" style={{ ["--tint" as string]: examScore >= 7 ? "var(--secondary)" : "38 92% 50%" }}>
                  <p className="text-sm font-semibold text-muted-foreground">{tx("Sua nota")}</p>
                  <p className="font-display text-5xl font-black tabular-nums">{examScore.toFixed(1)}<span className="text-2xl text-muted-foreground">/10</span></p>
                  {gradedCount < items.filter((q) => q.resposta).length && (
                    <p className="mt-1 text-xs text-muted-foreground">{tx("Ainda corrigindo algumas respostas…")}</p>
                  )}
                </div>
              )}
              <div className="grid grid-cols-3 gap-3">
                <Stat icon={<Zap className="h-4 w-4 text-accent" />} value={xp} label="XP ganho" />
                <Stat icon={<CheckCircle2 className="h-4 w-4 text-secondary" />} value={`${accuracy}%`} label="acertos" />
                <Stat icon={<Flame className="h-4 w-4 text-accent" />} value={streak} label="dias seguidos" />
              </div>
              <NestResult egg={sessionEgg} onOpen={() => navigate("/buddys")} />
              {masteryGain && speciesById(masteryGain.speciesId) && (() => {
            const sp = speciesById(masteryGain.speciesId)!;
            const m = masteryOf(sp, masteryGain.after);
            return (
              <div className="mx-auto w-full max-w-xs space-y-1 text-left">
                <p className="flex items-center justify-between text-sm font-semibold">
                  <span className="text-accent">{tx("+{n} de maestria com {nome}").replace("{n}", String(masteryGain.gained)).replace("{nome}", sp.name)}</span>
                  <span className="text-xs text-muted-foreground">{m.current ? tx(m.current.name) : tx("Sem nível")}</span>
                </p>
                <div className="h-1.5 overflow-hidden rounded-full bg-foreground/10"><div className="h-full rounded-full bg-gradient-to-r from-accent to-primary" style={{ width: `${Math.round(m.progress * 100)}%` }} /></div>
              </div>
            );
          })()}
          {bonusXp > 0 && speciesById(buddys.active) && (
                <p className="text-sm font-semibold text-secondary">{tx("Bônus do {nome}: +{n} XP").replace("{nome}", speciesById(buddys.active)!.name).replace("{n}", String(bonusXp))}</p>
              )}
              <p className="text-muted-foreground">
                {accuracy >= 70 ? "Mandou muito bem! Continue assim e o tema vira seu ponto forte." : "Cada pergunta errada é algo que você aprendeu hoje. Amanhã tem mais!"}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button variant="hero" onClick={() => addTime(10)} className="gap-2 rounded-full">
                  <Plus className="h-4 w-4" /> {tx("Mais 10 minutos")}
                </Button>
                <Button variant="outline" onClick={() => { setPhase("ready"); setDurationSec(totalMinutes * 60); setElapsed(0); creditedRef.current = 0; hatchedTierRef.current = null; serverSessionRef.current = null; setMasteryGain(null); setSessionEgg(null); }} className="gap-2 rounded-full">
                  <RotateCcw className="h-4 w-4" /> {tx("Nova sessão")}
                </Button>
                <Button variant="ghost" onClick={() => navigate("/")} className="rounded-full">{tx("Voltar ao início")}</Button>
              </div>
            </motion.div>
          )}
        </section>
      </main>

      <HatchDialog result={buddyResult} onClose={() => setBuddyResult(null)} />
      <RoutineSetupDialog open={setupOpen} onOpenChange={setSetupOpen} presetTopic={params.get("tema") || undefined} />
    </div>
  );
};

type Nest = ReturnType<typeof useBuddys>["state"];

/** Durante a sessão: o ovo que ela vai chocar, mudando a cada tempo alcançado (10, 15, 25, 45, 60 min, 2 h). */
const NestChip = ({ buddys, minutes, planned }: { buddys: Nest; minutes: number; planned: boolean }) => {
  const tier = tierFor(minutes);
  const next = nextTier(minutes);
  const from = tier?.min ?? 0;
  const progress = next ? (minutes - from) / (next.min - from) : 1;
  const companion = speciesById(buddys.active);
  const own = companion ? buddys.owned[companion.id] : undefined;
  const label = planned
    ? (tier ? tx("Esta sessão choca um {ovo}").replace("{ovo}", tx(tier.label)) : tx("Sessões a partir de {n} min chocam um ovo").replace("{n}", String(MIN_SESSION)))
    : tier ? tx("{ovo} garantido!").replace("{ovo}", tx(tier.label)) : tx("Ovo chocando: {m}/{g} min").replace("{m}", String(minutes)).replace("{g}", String(MIN_SESSION));
  return (
    <div className="flex items-center gap-3 rounded-full bg-card/60 py-1.5 pl-1.5 pr-4 text-left ring-1 ring-foreground/10" role="status">
      <EggArt tier={tier?.key ?? null} progress={planned ? 0 : progress} size={44} still />
      <div className="min-w-0">
        <p className="text-xs font-bold">{label}</p>
        {!planned && next && (
          <>
            <div className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-foreground/10">
              <div className="h-full rounded-full bg-gradient-to-r from-accent to-secondary transition-[width] duration-700" style={{ width: `${Math.min(100, progress * 100)}%` }} />
            </div>
            <p className="mt-0.5 text-[11px] text-muted-foreground">{tx("Mais {n} min para o {ovo}").replace("{n}", String(next.min - minutes)).replace("{ovo}", tx(next.label))}</p>
          </>
        )}
      </div>
      {companion && <BuddyArt species={companion} shiny={!!own?.useShiny} stage={stageOf(own?.xp ?? 0).key} size={44} still />}
    </div>
  );
};

/** No fim: qual ovo a sessão chocou e quanto faltou para o próximo. */
const NestResult = ({ egg, onOpen }: { egg: { tier: Tier | null; minutes: number } | null; onOpen: () => void }) => {
  if (!egg) return null;
  const next = nextTier(egg.minutes);
  return (
    <button type="button" onClick={onOpen} className="mx-auto flex w-full max-w-sm items-center gap-3 rounded-2xl bg-card/60 p-3 text-left ring-1 ring-foreground/10 transition hover:bg-card">
      <EggArt tier={egg.tier?.key ?? null} progress={egg.tier ? 1 : 0} size={56} still />
      <span className="min-w-0 flex-1 text-sm">
        <strong className="block">{egg.tier ? tx("Você chocou um {ovo}!").replace("{ovo}", tx(egg.tier.label)) : tx("Sessões a partir de {n} min chocam um ovo").replace("{n}", String(MIN_SESSION))}</strong>
        {next && <span className="text-muted-foreground">{tx("Com {n} min seguidos você choca um {ovo}").replace("{n}", next.min >= 120 ? "120" : String(next.min)).replace("{ovo}", tx(next.label))}</span>}
      </span>
    </button>
  );
};

const TIPS = [
  "Explicar com suas palavras fixa o conteúdo 2x mais que reler.",
  "Errar e corrigir na hora é um dos jeitos mais rápidos de aprender.",
  "Pausas curtas entre blocos de estudo ajudam a memória.",
  "Tente ligar o tema a algo do seu dia a dia.",
  "Revisar amanhã o que viu hoje evita esquecer na semana que vem.",
];

const ThinkingBuddy = ({ first = false }: { first?: boolean }) => {
  const [tip, setTip] = useState(() => Math.floor(Math.random() * TIPS.length));
  useEffect(() => {
    const id = window.setInterval(() => setTip((t) => (t + 1) % TIPS.length), 4000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-4" role="status">
      <div className="relative grid h-12 w-12 shrink-0 place-items-center">
        <span className="absolute inset-0 animate-ping rounded-full bg-primary/20" />
        <span className="relative grid h-10 w-10 place-items-center rounded-full bg-gradient-to-br from-primary to-secondary text-primary-foreground">
          <Sparkles className="h-5 w-5" />
        </span>
      </div>
      <div className="min-w-0">
        <p className="font-semibold">{first ? "O Buddy está preparando sua primeira pergunta…" : "O Buddy está lendo sua resposta…"}</p>
        <AnimatePresence mode="wait">
          <motion.p
            key={tip}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="text-sm text-muted-foreground"
          >
            💡 {TIPS[tip]}
          </motion.p>
        </AnimatePresence>
      </div>
    </div>
  );
};

const Stat = ({ icon, value, label }: { icon: React.ReactNode; value: React.ReactNode; label: string }) => (
  <div className="rounded-2xl border border-border/60 bg-card/50 px-2 py-2.5">
    <div className="flex items-center justify-center gap-1 font-display text-lg font-bold tabular-nums">{icon}{value}</div>
    <p className="text-[11px] text-muted-foreground">{label}</p>
  </div>
);

/** Mostra a resposta em tópicos (linhas com "- " ou frases), em vez de um bloco corrido. */
const AnswerTopics = ({ text }: { text: string }) => {
  const byLine = prettyMath(text).split(/\n+/).map((l) => l.replace(/^\s*(?:[-•*]|\d+[.)])\s*/, "").trim()).filter(Boolean);
  const items = byLine.length > 1 ? byLine : prettyMath(text).split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÂÊÔÃÕÇ0-9])/).map((s) => s.trim()).filter(Boolean);
  return (
    <ul className="space-y-2 border-t border-secondary/20 px-4 pb-4 pt-3 text-[15px] leading-relaxed text-foreground/90">
      {items.map((it, i) => (
        <li key={i} className="flex gap-2.5"><span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-secondary" />{it}</li>
      ))}
    </ul>
  );
};

const Feedback = ({ qa }: { qa: QA }) => {
  const ev = qa.avaliacao!;
  return (
    <div className="space-y-3">
      <div className={`flex items-start gap-3 rounded-2xl border p-4 ${ev.correta ? "border-secondary/40 bg-secondary/10" : "border-accent/40 bg-accent/10"}`}>
        {ev.correta ? <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-secondary" /> : <XCircle className="mt-0.5 h-6 w-6 shrink-0 text-accent" />}
        <div className="min-w-0 space-y-1">
          <p className="font-display font-bold">
            {ev.correta ? "Boa!" : "Quase lá"} <span className="tabular-nums text-muted-foreground">· nota {ev.nota}/10</span>
          </p>
          <p className="text-sm leading-relaxed">{prettyMath(ev.feedback)}</p>
        </div>
      </div>
      {ev.respostaBreve && (
        <div className="rounded-2xl border border-secondary/40 bg-secondary/10 px-4 py-3 text-sm">
          <p className="mb-1 inline-flex items-center gap-1.5 font-bold text-secondary"><Lightbulb className="h-4 w-4" />{tx("Resposta breve")}</p>
          <p className="text-[15px] font-semibold leading-relaxed text-foreground">{prettyMath(ev.respostaBreve)}</p>
          <p className="mt-1 text-xs text-muted-foreground">{tx("Acertou o essencial? Já conta como acerto.")}</p>
        </div>
      )}
      {ev.respostaModelo && (
        <details open={ev.nota < 7} className="ideal-answer group rounded-2xl text-sm">
          <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 font-bold text-foreground [&::-webkit-details-marker]:hidden">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-secondary to-primary text-primary-foreground shadow-[0_6px_16px_-6px_hsl(var(--secondary)/0.8)]">
              <Lightbulb className="h-4 w-4" />
            </span>
            {tx(ev.respostaBreve ? "Resposta completa" : "Resposta ideal")}
            <ChevronDown className="ml-auto h-4 w-4 text-secondary transition-transform group-open:rotate-180" />
          </summary>
          <AnswerTopics text={ev.respostaModelo} />
        </details>
      )}
      {(ev.melhorar || (ev.conceitos && ev.conceitos.length > 0)) && (
        <div className="tint-card space-y-2 p-4 text-sm" style={{ ["--tint" as string]: "38 92% 50%" }}>
          <p className="inline-flex items-center gap-1.5 font-bold"><Crown className="h-4 w-4 text-accent" />{tx("Correção detalhada Pro")}</p>
          {ev.melhorar && <p className="leading-relaxed"><strong>{tx("Para chegar no 10:")}</strong> {ev.melhorar}</p>}
          {ev.conceitos && ev.conceitos.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {ev.conceitos.map((c) => <span key={c} className="rounded-full bg-accent/15 px-2.5 py-0.5 text-xs font-semibold text-accent">{c}</span>)}
            </div>
          )}
        </div>
      )}
      <div className="flex gap-2 rounded-xl border border-primary/20 bg-primary/10 px-4 py-2.5 text-sm">
        <span className="shrink-0 font-bold text-primary">{tx("Sua resposta:")}</span>
        <span className="text-foreground/85">{qa.resposta}</span>
      </div>
    </div>
  );
};

/** Pergunta já respondida: clique para rever a pergunta inteira, sua resposta e a correção. */
const PastQuestion = ({ qa, index }: { qa: QA; index: number }) => {
  const [open, setOpen] = useState(false);
  return (
    <motion.div
      layout
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      className={`overflow-hidden rounded-2xl border bg-card/30 text-sm transition-colors ${open ? "border-primary/40" : "border-border/50 hover:border-foreground/20"}`}
    >
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-2.5 text-left"
      >
        {qa.avaliacao?.correta ? <CheckCircle2 className="h-4 w-4 shrink-0 text-secondary" /> : qa.avaliacao ? <XCircle className="h-4 w-4 shrink-0 text-accent" /> : <span className="h-4 w-4 shrink-0" />}
        <span className="shrink-0 font-semibold text-muted-foreground">#{index}</span>
        <span className={open ? "font-semibold" : "truncate"}>{prettyMath(qa.pergunta)}</span>
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {qa.avaliacao ? <span className="tabular-nums text-muted-foreground">{qa.avaliacao.nota}/10</span> : qa.resposta ? <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" /> : null}
          <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
        </span>
      </button>
      {open && (
        <div className="space-y-3 border-t border-border/50 px-4 pb-4 pt-3">
          {qa.figura && <QuestionFigure figura={qa.figura} />}
          {qa.avaliacao ? (
            <Feedback qa={qa} />
          ) : qa.resposta ? (
            <>
              <div className="flex gap-2 rounded-xl border border-primary/20 bg-primary/10 px-4 py-2.5">
                <span className="shrink-0 font-bold text-primary">{tx("Sua resposta:")}</span>
                <span className="text-foreground/85">{qa.resposta}</span>
              </div>
              <p className="text-xs text-muted-foreground">{tx("Corrigindo…")}</p>
            </>
          ) : (
            <p className="text-xs text-muted-foreground">{tx("Sem resposta.")}</p>
          )}
        </div>
      )}
    </motion.div>
  );
};

export default StudySession;
