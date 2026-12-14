import { useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { useTranslation } from "react-i18next";
import { useFeature } from "@/hooks/useFeature";
import { BookOpen, Clock, Layers, Dumbbell, MessageCircle, ArrowRight, Loader2, Download, Crown, Sparkles } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useSubscription } from "@/hooks/useSubscription";
import { tx } from "@/i18n/tx";
import { StudyContent } from "@/types/study";
import { ObjectiveSection } from "./sections/ObjectiveSection";
import { SummarySection } from "./sections/SummarySection";
import { StepsSection } from "./sections/StepsSection";
import { ExercisesSection } from "./sections/ExercisesSection";
import { ErrorsSection } from "./sections/ErrorsSection";
import { MindMapSection } from "./sections/MindMapSection";
import { StudyPlanSection } from "./sections/StudyPlanSection";
import { SourcesSection } from "./sections/SourcesSection";
import { VideosSection } from "./sections/VideosSection";
import { ImagesSection } from "./sections/ImagesSection";
import { ImageAnalysisSection } from "./sections/ImageAnalysisSection";
import { BlackboardSection } from "./sections/BlackboardSection";

interface AIImage {
  tipo: "ai";
  label?: string;
  url: string;
  descricao: string;
}

interface WebImage {
  tipo: "web";
  label?: string;
  searchUrl: string;
  descricao: string;
}

interface StudyResultProps {
  content: StudyContent;
  tema: string;
  nivel?: string;
  aiImages?: AIImage[];
  webImages?: WebImage[];
  imagesLoading?: boolean;
  onGenerateExercise?: (taskDescription: string) => void;
  isGeneratingExercise?: boolean;
  /** Hides the big "study material" header (used when showing a single part live). */
  compact?: boolean;
  boardOnly?: boolean;
}

export function StudyResult(props: StudyResultProps) {
  const { t } = useTranslation();
  const { content } = props;
  // Allow render when the AI returned only part of the material (live classroom parts)
  const hasAnyContent = content && (
    content.objetivo || content.resumo || content.analiseImagem || content.demonstracoes || content.quadroNegro ||
    content.exercicios || content.errosComuns || content.mapaVisual || content.planoEstudo || content.fontes
  );
  if (!hasAnyContent) {
    return (
      <div className="text-center py-12 space-y-4">
        <p className="text-muted-foreground">{t('result.contentNotLoaded')}</p>
      </div>
    );
  }
  return <StudyResultView {...props} />;
}

type NavPart = { id: string; label: string; emoji: string };

/** Menu fixo das partes do estudo. Guarda sozinho a parte ativa: ao rolar, só ele é redesenhado. */
function ResultNav({ parts, rootRef }: { parts: NavPart[]; rootRef: RefObject<HTMLDivElement> }) {
  const { t } = useTranslation();
  const ids = parts.map((p) => p.id).join(",");
  const [active, setActive] = useState(parts[0]?.id);
  const barRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const els = parts.map((p) => document.getElementById(`sec-${p.id}`)).filter(Boolean) as HTMLElement[];
    const io = new IntersectionObserver((entries) => {
      const vis = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (vis) setActive(vis.target.id.replace("sec-", ""));
    }, { rootMargin: "-140px 0px -55% 0px" });
    els.forEach((el) => io.observe(el));
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = rootRef.current; if (!el) return;
        const r = el.getBoundingClientRect();
        const total = r.height - window.innerHeight;
        const v = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
        if (barRef.current) barRef.current.style.transform = `scaleX(${v})`;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => { io.disconnect(); window.removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, [ids]);

  // Mantém a pílula ativa visível na barra.
  useEffect(() => {
    // Só rola a barra na horizontal: scrollIntoView também movia a página inteira.
    const nav = navRef.current;
    const pill = nav?.querySelector<HTMLElement>(`[data-nav="${active}"]`);
    if (nav && pill) nav.scrollTo({ left: pill.offsetLeft - nav.clientWidth / 2 + pill.clientWidth / 2, behavior: "smooth" });
  }, [active]);

  const goTo = (id: string) => document.getElementById(`sec-${id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <nav aria-label={t("result.sections", "Partes do material")} className="sticky top-[57px] z-30 -mx-4 bg-background/95 px-4 py-2 sm:top-[73px] md:mx-0 md:rounded-2xl md:px-2">
      <div ref={navRef} className="relative flex gap-1.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {parts.map((p) => (
          <button key={p.id} type="button" data-nav={p.id} onClick={() => goTo(p.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${active === p.id ? "bg-primary text-primary-foreground shadow" : "bg-card text-muted-foreground ring-1 ring-foreground/10 hover:text-foreground"}`}>
            <span aria-hidden>{p.emoji}</span>{p.label}
          </button>
        ))}
      </div>
      <div className="mt-2 h-1 overflow-hidden rounded-full bg-foreground/10">
        <div ref={barRef} className="h-full origin-left rounded-full bg-gradient-to-r from-primary to-secondary" style={{ transform: "scaleX(0)" }} />
      </div>
    </nav>
  );
}

const SIMPLER_PARTS = new Set(["resumo", "passos", "mapa", "erros", "objetivo"]);

function StudyResultView({ content, tema, nivel, aiImages, imagesLoading, onGenerateExercise, isGeneratingExercise, compact, boardOnly }: StudyResultProps) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { isBuddy } = useSubscription();
  const imagesOn = useFeature("images").on;
  const videosOn = useFeature("videos").on;
  const sourcesOn = useFeature("sources").on;
  // PDF é benefício Pro: baixa um arquivo PDF pronto (capa, seções coloridas, gabarito no fim).
  // Idiomas de outro alfabeto (russo, japonês, chinês) usam a impressão do navegador.
  const [pdfBusy, setPdfBusy] = useState(false);
  const exportPdf = async () => {
    if (!isBuddy) { navigate("/pro"); return; }
    setPdfBusy(true);
    try {
      const { canBuildStudyPdf, downloadStudyPdf } = await import("@/lib/studyPdf");
      if (canBuildStudyPdf(content)) { downloadStudyPdf(content, tema, nivel); return; }
    } catch (e) {
      console.error("PDF:", e);
    } finally {
      setPdfBusy(false);
    }
    document.body.classList.add("lb-printing");
    const done = () => { document.body.classList.remove("lb-printing"); window.removeEventListener("afterprint", done); };
    window.addEventListener("afterprint", done);
    window.print();
  };
  const askSimpler = (label: string) => {
    window.dispatchEvent(new CustomEvent("lb-study-ask", {
      detail: tx("Explique a parte \"{parte}\" de {tema} de um jeito bem mais simples, com um exemplo do dia a dia.").replace("{parte}", label).replace("{tema}", tema),
    }));
  };
  const summaryImage = aiImages?.find(img => img.label === "summary");
  const stepImages = aiImages?.filter(img => img.label?.startsWith("step-"));
  const mindmapImages = aiImages?.filter(img => img.label?.startsWith("mindmap"));
  const generalAiImages = aiImages?.filter(img => !img.label || img.label === "diagram" || img.label === "concepts");
  // Partes do material, na ordem em que o aluno aprende melhor.
  type Part = { id: string; label: string; emoji: string; node: ReactNode };
  const parts: Part[] = [];
  const add = (cond: unknown, id: string, label: string, emoji: string, node: ReactNode) => { if (cond) parts.push({ id, label, emoji, node }); };
  if (!boardOnly) {
    add(content.analiseImagem, "foto", t("result.navPhoto", "Sua foto"), "📷", <ImageAnalysisSection data={content.analiseImagem!} />);
    add(content.objetivo, "objetivo", t("result.navGoal", "Objetivo"), "🎯", <ObjectiveSection data={content.objetivo!} />);
    add(content.resumo, "resumo", t("result.navSummary", "Resumo"), "📝", <SummarySection data={content.resumo!} summaryImage={summaryImage} imagesLoading={imagesLoading} />);
    add(content.demonstracoes, "passos", t("result.navSteps", "Passo a passo"), "🪜", <StepsSection data={content.demonstracoes!} stepImages={stepImages} imagesLoading={imagesLoading} tema={tema} nivel={nivel} />);
    add(content.mapaVisual, "mapa", t("result.navMap", "Mapa mental"), "🧠", <MindMapSection data={content.mapaVisual!} aiImages={mindmapImages} imagesLoading={imagesLoading} />);
    add(content.errosComuns, "erros", t("result.navErrors", "Erros comuns"), "⚠️", <ErrorsSection data={content.errosComuns!} />);
    add(content.exercicios, "exercicios", t("result.navExercises", "Exercícios"), "✏️", <ExercisesSection data={content.exercicios!} />);
    add(imagesOn && (!compact || generalAiImages?.length || content.imagensIlustrativas), "imagens", t("result.navImages", "Imagens"), "🖼️", <ImagesSection aiImages={generalAiImages} isLoading={imagesLoading} data={content.imagensIlustrativas} tema={tema} />);
    add(videosOn && content.videosRecomendados, "videos", t("result.navVideos", "Vídeos"), "🎬", <VideosSection data={content.videosRecomendados!} tema={tema} />);
    add(content.planoEstudo, "plano", t("result.navPlan", "Plano"), "📅", <StudyPlanSection data={content.planoEstudo!} onGenerateExercise={onGenerateExercise} isGeneratingExercise={isGeneratingExercise} />);
    add(sourcesOn && content.fontes, "fontes", t("result.navSources", "Fontes"), "🔗", <SourcesSection data={content.fontes!} tema={tema} />);
  }
  const showBoard = !compact || boardOnly;
  const navParts = showBoard ? [{ id: "quadro", label: t("result.navBoard", "Quadro"), emoji: "🧑‍🏫" }, ...parts] : parts;

  // Tempo estimado de leitura (~200 palavras/min).
  const minutes = useMemo(() => {
    const words = JSON.stringify(content).replace(/[{}[\]",:]/g, " ").split(/\s+/).filter(Boolean).length;
    return Math.max(2, Math.round(words / 200));
  }, [content]);

  const rootRef = useRef<HTMLDivElement>(null);

  return (
    <div ref={rootRef} className="lb-gen lb-print-area space-y-6 px-1 md:space-y-8 md:px-0">
      {!compact && (
        <>
          <header className="tint-card space-y-4 p-6 sm:p-8" style={{ ["--tint" as string]: "217 91% 60%" }}>
            <span className="lb-pill"><BookOpen className="h-4 w-4" />{t("result.studyMaterial", "Material de estudo")}</span>
            <h2 className="font-display text-3xl font-black leading-[1.08] tracking-tight sm:text-4xl md:text-5xl">
              <span className="lb-grad-text">{tema}</span>
            </h2>
            <div className="flex flex-wrap gap-2 text-sm">
              <button type="button" onClick={exportPdf} disabled={pdfBusy}
                className="inline-flex items-center gap-1.5 rounded-full bg-accent px-3 py-1 font-bold text-accent-foreground transition active:scale-95 print:hidden">
                {pdfBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}{tx("Baixar PDF")}{!isBuddy && <Crown className="h-3.5 w-3.5" aria-label="Pro" />}
              </button>
              {nivel && <span className="rounded-full bg-background/60 px-3 py-1 font-medium ring-1 ring-foreground/10">{t(`levels.${nivel}`, nivel)}</span>}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-background/60 px-3 py-1 font-medium ring-1 ring-foreground/10"><Clock className="h-3.5 w-3.5" />~{minutes} min</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-background/60 px-3 py-1 font-medium ring-1 ring-foreground/10"><Layers className="h-3.5 w-3.5" />{navParts.length} {t("result.parts", "partes")}</span>
            </div>
          </header>

          <ResultNav parts={navParts} rootRef={rootRef} />
        </>
      )}

      <div className="lb-expand-sections space-y-5 md:space-y-7">
        {showBoard && (
          <section id="sec-quadro" className="scroll-mt-40">
            <BlackboardSection data={content.quadroNegro} steps={content.demonstracoes?.passos} summary={content.resumo} objective={content.objetivo} tema={tema} />
          </section>
        )}
        {parts.map((p) => (
          <section key={p.id} id={`sec-${p.id}`} className="group/sec relative scroll-mt-40">
            {p.node}
            {!compact && SIMPLER_PARTS.has(p.id) && (
              <button type="button" onClick={() => askSimpler(p.label)}
                className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-card px-3 py-1.5 text-xs font-semibold text-muted-foreground ring-1 ring-foreground/10 transition hover:text-foreground active:scale-95 print:hidden">
                <Sparkles className="h-3.5 w-3.5 text-secondary" />{tx("Explicar mais simples")}
              </button>
            )}
          </section>
        ))}
      </div>

      {!compact && !boardOnly && (
        <section className="tint-card p-6 sm:p-7" style={{ ["--tint" as string]: "174 72% 45%" }}>
          <h3 className="font-display text-2xl font-black">{t("result.nextTitle", "E agora?")}</h3>
          <p className="mt-1 text-muted-foreground">{t("result.nextDesc", "Fixe o que aprendeu: treine ou tire uma dúvida com o Buddy.")}</p>
          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {onGenerateExercise && (
              <button type="button" disabled={isGeneratingExercise} onClick={() => onGenerateExercise(tema)}
                className="flex items-center gap-3 rounded-2xl bg-gradient-to-br from-primary to-secondary p-4 text-left font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5 disabled:opacity-60">
                {isGeneratingExercise ? <Loader2 className="h-6 w-6 animate-spin" /> : <Dumbbell className="h-6 w-6" />}
                <span className="flex-1">{t("result.nextTrain", "Treinar com 5 exercícios")}</span>
                <ArrowRight className="h-5 w-5" />
              </button>
            )}
            <button type="button" onClick={() => document.getElementById("study-chat")?.scrollIntoView({ behavior: "smooth", block: "start" })}
              className="flex items-center gap-3 rounded-2xl bg-card p-4 text-left font-semibold ring-1 ring-foreground/10 transition-transform hover:-translate-y-0.5">
              <MessageCircle className="h-6 w-6 text-secondary" />
              <span className="flex-1">{t("result.nextAsk", "Tirar uma dúvida sobre o tema")}</span>
              <ArrowRight className="h-5 w-5 text-muted-foreground" />
            </button>
          </div>
        </section>
      )}
    </div>
  );
}