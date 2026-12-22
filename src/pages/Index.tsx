import { trackMission } from "@/lib/missions";
import { lazy, Suspense, useState, useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { StudyForm } from "@/components/StudyForm";
import { Hero } from "@/components/home/Hero";
import { requestVideo } from "@/lib/videoRequest";
import { IntroScreen } from "@/components/home/IntroScreen";
import { TodayPanel } from "@/components/home/TodayPanel";
import { useStudyProfile, currentStudyProfile, useAiProfile } from "@/hooks/useStudyProfile";
import { levelForGrade, resolveComplexity, type HomeTool } from "@/lib/studyProfile";
import { SimpleHome } from "@/components/profile/SimpleHome";
import { StudyProfileChip } from "@/components/profile/StudyProfileChip";

import { triggerRateLimit } from "@/components/RateLimitBar";
import { StudyContent, StudyFormData, StudyPlanContent, StudyPlanFormData } from "@/types/study";
import { ExerciseContent, ExerciseFormData } from "@/types/exercises";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useFeature } from "@/hooks/useFeature";
import { BookOpen, Brain, Sparkles, ArrowLeft, Dumbbell, PenTool, History, Loader2, Languages, CalendarDays, BarChart3, Crown, MessageCircle, Award } from "lucide-react";
import learnBuddyLogo from "@/assets/learn-buddy-logo.png";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { UserMenu } from "@/components/UserMenu";
import { SEO } from "@/components/SEO";
import { LanguageSelector } from "@/components/LanguageSelector";
import { CreditsDisplay } from "@/components/CreditsDisplay";
import { HeaderBuddy } from "@/components/buddys/HeaderBuddy";
import { tx } from "@/i18n/tx";
import { useAuth } from "@/hooks/useAuth";
import { useCredits } from "@/hooks/useCredits";
import { supabase } from "@/integrations/supabase/client";
import { useAchievements } from '@/hooks/useAchievements';
import { useIsMobile } from "@/hooks/use-mobile";
import { useProfile } from "@/hooks/useProfile";
import { MobileTopBar } from "@/components/mobile/MobileTopBar";
import { MobileDrawer, fetchHistoryContent, type MobileMode, type MobilePanel, type RecentEntry } from "@/components/mobile/MobileDrawer";
import { MobileComposer } from "@/components/mobile/MobileComposer";
import { normalizeExercises, normalizePlan, normalizeStudyContent } from "@/lib/studyContent";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";

const ExerciseForm = lazy(() => import("@/components/ExerciseForm").then((module) => ({ default: module.ExerciseForm })));
const ExerciseResult = lazy(() => import("@/components/ExerciseResult").then((module) => ({ default: module.ExerciseResult })));
const FloatingActions = lazy(() => import("@/components/FloatingActions").then((module) => ({ default: module.FloatingActions })));
const GeneratingOverlay = lazy(() => import("@/components/GeneratingOverlay").then((module) => ({ default: module.GeneratingOverlay })));
const HistoryTab = lazy(() => import("@/components/HistoryTab").then((module) => ({ default: module.HistoryTab })));
const StudyResult = lazy(() => import("@/components/StudyResult").then((module) => ({ default: module.StudyResult })));
const SupportChat = lazy(() => import("@/components/SupportChat").then((module) => ({ default: module.SupportChat })));
const StudyPlanSection = lazy(() => import("@/components/sections/StudyPlanSection").then((m) => ({ default: m.StudyPlanSection })));
const StudyPlanForm = lazy(() => import("@/components/StudyPlanForm").then((m) => ({ default: m.StudyPlanForm })));
const FeatureCarousel = lazy(() => import("@/components/FeatureCarousel").then((m) => ({ default: m.FeatureCarousel })));
const PromoBanners = lazy(() => import("@/components/PromoBanners").then((m) => ({ default: m.PromoBanners })));
const EngineNoticeBanner = lazy(() => import("@/components/EngineNoticeBanner").then((m) => ({ default: m.EngineNoticeBanner })));
const BuddyGiftBanner = lazy(() => import("@/components/buddys/BuddyGiftBanner").then((m) => ({ default: m.BuddyGiftBanner })));
const EventBuddyBanner = lazy(() => import("@/components/buddys/EventBuddyBanner").then((m) => ({ default: m.EventBuddyBanner })));
const UpdateNoticeBanner = lazy(() => import("@/components/UpdateNoticeBanner").then((m) => ({ default: m.UpdateNoticeBanner })));
const AdSenseSlot = lazy(() => import("@/components/AdSenseSlot").then((m) => ({ default: m.AdSenseSlot })));
const ProHomePanel = lazy(() => import("@/components/buddy/ProHomePanel").then((m) => ({ default: m.ProHomePanel })));
const ContentFeedback = lazy(() => import("@/components/feedback/ContentFeedback").then((m) => ({ default: m.ContentFeedback })));
const WelcomeFlow = lazy(() => import("@/components/profile/WelcomeFlow").then((m) => ({ default: m.WelcomeFlow })));
/** Nível dos atalhos rápidos: o do ano escolar do aluno (antes era sempre "medio", que no servidor é faculdade). */
const quickLevel = () => levelForGrade(currentStudyProfile().grade) || "medio";
const DifferentialTab = lazy(() => import("@/components/home/DifferentialTab").then((m) => ({ default: m.DifferentialTab })));
const ProBenefitsTab = lazy(() => import("@/components/buddy/ProBenefitsTab").then((m) => ({ default: m.ProBenefitsTab })));
const PlanComparison = lazy(() => import("@/components/PlanComparison").then((m) => ({ default: m.PlanComparison })));
const SocialProof = lazy(() => import("@/components/home/SocialProof").then((m) => ({ default: m.SocialProof })));
const ExamModeCard = lazy(() => import("@/components/ExamModeCard"));
const DailyReviewCard = lazy(() => import("@/components/DailyReviewCard"));
const StudyChat = lazy(() => import("@/components/StudyChat").then((m) => ({ default: m.StudyChat })));
const AccountPanel = lazy(() => import("@/components/AccountPanel"));
const StartGrid = lazy(() => import("@/components/home/StartGrid").then((m) => ({ default: m.StartGrid })));
const BuddysBanner = lazy(() => import("@/components/buddys/BuddysBanner").then((m) => ({ default: m.BuddysBanner })));
const RewardedAdButton = lazy(() => import("@/components/RewardedAdButton").then((m) => ({ default: m.RewardedAdButton })));





const pageVariants = {
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const } },
  exit: { opacity: 0, y: -6, transition: { duration: 0.35, ease: [0.4, 0, 0.2, 1] as const } },
};


const tabContentVariants = {
  initial: { opacity: 0, x: 20 },
  animate: { opacity: 1, x: 0, transition: { duration: 0.3, ease: "easeOut" as const } },
  exit: { opacity: 0, x: -20, transition: { duration: 0.2, ease: "easeOut" as const } },
};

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

/** Mounts heavy, below-the-fold widgets only after the page is interactive. */
const useDeferredMount = () => {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const idle = (window as any).requestIdleCallback as undefined | ((cb: () => void, o?: any) => number);
    if (idle) {
      const id = idle(() => setReady(true), { timeout: 1500 });
      return () => (window as any).cancelIdleCallback?.(id);
    }
    const timer = window.setTimeout(() => setReady(true), 600);
    return () => window.clearTimeout(timer);
  }, []);
  return ready;
};

interface PlatformSettings {
  exercisesEnabled: boolean;
  studyGenEnabled: boolean;
  rankingEnabled: boolean;
  trailEnabled: boolean;
}

const getSettings = (): PlatformSettings => {
  try {
    const stored = localStorage.getItem('lb_platform_settings');
    if (stored) {
      const raw = JSON.parse(stored);
      // If old format had contentGenerationEnabled=false but no explicit studyGenEnabled/exercisesEnabled,
      // migrate: use contentGenerationEnabled value. Otherwise default true.
      const hasExplicitStudy = 'studyGenEnabled' in raw;
      const hasExplicitExercises = 'exercisesEnabled' in raw;
      return {
        exercisesEnabled: hasExplicitExercises ? raw.exercisesEnabled : (raw.contentGenerationEnabled ?? true),
        studyGenEnabled: hasExplicitStudy ? raw.studyGenEnabled : (raw.contentGenerationEnabled ?? true),
        rankingEnabled: raw.rankingEnabled ?? true,
        trailEnabled: raw.trailEnabled ?? true,
      };
    }
  } catch (e) {}
  return { exercisesEnabled: true, studyGenEnabled: true, rankingEnabled: true, trailEnabled: true };
};

const Index = () => {
  const navigate = useNavigate();
  const { settings: siteSettings } = useSiteSettings();
  // Chaves do painel admin: chat some quando desligado; abas mostram o aviso "em desenvolvimento".
  const chatFeature = useFeature("chat");
  const exercisesFeature = useFeature("exercises");
  const planFeature = useFeature("plan");
  const historyFeature = useFeature("history");
  const trailFeature = useFeature("trail");
  const tabFeature = (tab: string) =>
    tab === "exercises" ? exercisesFeature : tab === "plan" ? planFeature : tab === "history" ? historyFeature : null;
  const deferredReady = useDeferredMount();
  const [isLoading, setIsLoading] = useState(false);
  const [isFinishingStudy, setIsFinishingStudy] = useState(false);
  const [studyContent, setStudyContent] = useState<StudyContent | null>(null);
  const [currentTema, setCurrentTema] = useState("");
  const [currentNivel, setCurrentNivel] = useState("");
  
  const [isExerciseLoading, setIsExerciseLoading] = useState(false);
  const [isFinishingExercise, setIsFinishingExercise] = useState(false);
  const [exerciseContent, setExerciseContent] = useState<ExerciseContent | null>(null);

  const [isPlanLoading, setIsPlanLoading] = useState(false);
  const [isFinishingPlan, setIsFinishingPlan] = useState(false);
  const [planContent, setPlanContent] = useState<StudyPlanContent | null>(null);
  const [currentPlanTema, setCurrentPlanTema] = useState("");

  const studyResultRef = useRef<HTMLDivElement>(null);
  const exerciseResultRef = useRef<HTMLDivElement>(null);
  const planResultRef = useRef<HTMLDivElement>(null);

  const [settings, setSettings] = useState<PlatformSettings>(getSettings());
  const [activeTab, setActiveTab] = useState(() => {
    const s = getSettings();
    if (s.studyGenEnabled) return "study";
    if (s.exercisesEnabled) return "exercises";
    return "history";
  });
  const [presetTema, setPresetTema] = useState<string | undefined>(undefined);
  const [presetModoResumo, setPresetModoResumo] = useState<boolean | undefined>(undefined);
  const [exercisePresetTema, setExercisePresetTema] = useState<string | undefined>(undefined);
  const [planPreset, setPlanPreset] = useState<{ tema: string; dias: number; id: number } | null>(null);
  // Quem já está logado vê a página principal completa na hora; visitantes começam pela intro.
  const { profile: studyProfile } = useStudyProfile();
  const uiMode = resolveComplexity(studyProfile);
  const [simpleChoice, setSimpleChoice] = useState<HomeTool | null>(null);
  const [introOpen, setIntroOpen] = useState(() => {
    try { return !Object.keys(localStorage).some((k) => /^sb-.+-auth-token$/.test(k)); } catch { return true; }
  });

  const submitRef = useRef<((data: StudyFormData) => void) | null>(null);

  const handlePickTopic = useCallback((topic: string, tab: string = "study") => {
    setActiveTab(tab);
    if (topic) {
      setPresetTema(topic);
      setPresetModoResumo(false);
    }
    // Gera na própria tela inicial, sem redirecionar para a home completa
    if (topic && tab === "study") {
      setTimeout(() => {
        submitRef.current?.({ tema: topic, nivel: quickLevel(), duvidas: "" });
      }, 0);
      return;
    }
    setIntroOpen(false);
  }, []);




  
  // Image states
  const [aiImages, setAiImages] = useState<AIImage[]>([]);
  // Conteúdo de onde os exercícios saíram: "Voltar" retorna para ele, não para a página inicial.
  const studyBackRef = useRef<{ content: StudyContent; tema: string; aiImages: AIImage[]; webImages: WebImage[] } | null>(null);
  const [hasStudyBack, setHasStudyBack] = useState(false);
  const [webImages, setWebImages] = useState<WebImage[]>([]);
  const [imagesLoading, setImagesLoading] = useState(false);

  const { checkAndUnlock } = useAchievements();
  const { toast } = useToast();
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const aiProfile = useAiProfile();
  useEffect(() => { if (user) setIntroOpen(false); }, [user]);
  const { hasCredits, consumeCredit } = useCredits();
  const [isTranslating, setIsTranslating] = useState(false);
  const contentLanguageRef = useRef(i18n.language);
  // Geração em andamento: permite cancelar pela tela de espera.
  const genAbortRef = useRef<{ controller: AbortController; byUser: boolean } | null>(null);
  const cancelGeneration = useCallback(() => {
    if (genAbortRef.current) { genAbortRef.current.byUser = true; genAbortRef.current.controller.abort(); }
  }, []);

  // Sync settings when Admin alters them across tabs
  useEffect(() => {
    const handleSettingsChange = () => {
      const s = getSettings();
      setSettings(s);
      if (!s.studyGenEnabled && activeTab === 'study') {
        setActiveTab(s.exercisesEnabled ? 'exercises' : 'history');
      } else if (!s.exercisesEnabled && activeTab === 'exercises') {
        setActiveTab(s.studyGenEnabled ? 'study' : 'history');
      }
    };
    window.addEventListener('lb_settings_changed', handleSettingsChange);
    // Also listen to storage events if changed in another tab
    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'lb_platform_settings') handleSettingsChange();
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('lb_settings_changed', handleSettingsChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, [activeTab]);

  // Translate content when language changes
  useEffect(() => {
    const handleLanguageChange = async (newLang: string) => {
      if (newLang === contentLanguageRef.current) return;
      
      const hasContent = studyContent || exerciseContent;
      contentLanguageRef.current = newLang;
      
      if (!hasContent) {
        return;
      }

      setIsTranslating(true);
      try {
        const { data: sessionData } = await supabase.auth.getSession();
        const headers: Record<string, string> = { "Content-Type": "application/json" };
        if (sessionData.session?.access_token) {
          headers.Authorization = `Bearer ${sessionData.session.access_token}`;
        }

        if (studyContent) {
          const response = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/translate-content`,
            { method: "POST", headers, body: JSON.stringify({ content: studyContent, targetLanguage: newLang, contentType: "study" }) }
          );
          if (response.ok) {
            const translated = await response.json();
            if (contentLanguageRef.current === newLang) {
              setStudyContent(translated);
            }
          }
        }

        if (exerciseContent) {
          const response = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/translate-content`,
            { method: "POST", headers, body: JSON.stringify({ content: exerciseContent, targetLanguage: newLang, contentType: "exercise" }) }
          );
          if (response.ok) {
            const translated = await response.json();
            if (contentLanguageRef.current === newLang) {
              setExerciseContent(translated);
            }
          }
        }
      } catch (error) {
        console.error("Translation error:", error);
        toast({ title: t('premium.error'), description: "Translation failed", variant: "destructive" });
      } finally {
        setIsTranslating(false);
      }
    };

    i18n.on('languageChanged', handleLanguageChange);
    return () => { i18n.off('languageChanged', handleLanguageChange); };
  }, [studyContent, exerciseContent, i18n, toast, t]);

  const saveToHistory = async (type: "study" | "exercise", topic: string, level: string | null, content: any, meta?: Record<string, any>) => {
    if (!user) return;
    try {
      await supabase.from("user_history").insert({
        user_id: user.id,
        type,
        topic,
        level,
        content: { ...content, _meta: meta },
      });
    } catch (e) {
      console.error("Error saving to history:", e);
    }
  };

  const fetchImages = useCallback(async (_tema: string, _nivel: string, _passos?: Array<{ titulo: string; conceito: string }>) => {
    // AI image generation disabled. Real images are now linked via Google Images search from the result UI.
    setImagesLoading(false);
    setAiImages([]);
    setWebImages([]);
  }, []);

  /**
   * Waits until the result container is actually mounted in the DOM and its
   * children are painted. This guarantees the overlay only fades away once
   * the generated content is visible behind it.
   */
  const waitForContentPaint = (ref: React.RefObject<HTMLElement | null>, timeout = 3000) => {
    return new Promise<void>((resolve) => {
      const start = Date.now();
      const finish = () => resolve();
      const check = () => {
        const el = ref.current;
        if (el && el.children.length > 0) {
          // Double rAF ensures the browser has painted the content.
          requestAnimationFrame(() => requestAnimationFrame(finish));
          return;
        }
        if (Date.now() - start > timeout) {
          resolve();
          return;
        }
        requestAnimationFrame(check);
      };
      check();
    });
  };

  const handleSubmit = async (data: StudyFormData) => {

    if (!hasCredits) {
      toast({ title: t('credits.noCredits'), description: user ? t('credits.earnMore') : t('credits.signupForMore'), variant: 'destructive' });
      return;
    }
    setIsLoading(true);
    setCurrentTema(data.tema);
    setCurrentNivel(data.nivel || "");
    setStudyContent(null);
    setAiImages([]);
    setWebImages([]);

    try {
      const { supabase } = await import('@/integrations/supabase/client');
      const { data: sessionData } = await supabase.auth.getSession();
      
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (sessionData.session?.access_token) {
        headers.Authorization = `Bearer ${sessionData.session.access_token}`;
      }

      const controller = new AbortController();
      genAbortRef.current = { controller, byUser: false };
      const timeoutId = setTimeout(() => controller.abort(), 120000); // 2 min timeout

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-study-content`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ 
            tema: data.tema, nivel: data.nivel,
            duvidas: data.duvidas, idioma: i18n.language,
            imagemBase64: data.imagemBase64,
            materia: data.materia,
            objetivo: data.objetivo,
            dataProva: data.dataProva,
            notaAlvo: data.notaAlvo,
            modoResumo: data.modoResumo,
            perfil: aiProfile(),

          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Erro desconhecido" }));
        if (response.status === 429) {
          const retryAfter = Number(response.headers.get("retry-after")) || 60;
          triggerRateLimit(retryAfter);
          throw new Error("Limite de requisições excedido. Aguarde alguns instantes.");
        }
        if (response.status === 402) throw new Error("Créditos insuficientes.");
        throw new Error(errorData.error || "Erro ao gerar conteúdo");
      }

      const content = normalizeStudyContent(await response.json());
      // Accept the response if it has the standard study fields OR just the image analysis
      // (when the user uploaded only an image, the AI may return mostly analiseImagem)
      const hasUsableContent = content && (
        (content.objetivo && content.resumo) || content.analiseImagem
      );
      if (!hasUsableContent) {
        throw new Error("O conteúdo gerado está incompleto. Tente novamente.");
      }

      // Set content first (renders behind overlay), then play finish animation
      setStudyContent(content);
      contentLanguageRef.current = i18n.language;
      await consumeCredit();
      saveToHistory("study", data.tema, data.nivel, content);

      // Start image generation IN PARALLEL with the finishing animation,
      // so images are ready (or close to it) when overlay disappears — works on mobile too.
      const passos = content.demonstracoes?.passos?.map((p: any) => ({
        titulo: p.titulo,
        conceito: p.conceito,
      }));
      const imagesPromise = fetchImages(data.tema, data.nivel, passos);

      toast({
        title: t('generate.success'),
        description: t('generate.successDesc'),
      });
      trackMission("study");
      // Trigger achievement
      checkAndUnlock('generate_study');

      // Keep the "generating" animation running while images load,
      // so the user never sees an empty/blank result behind the overlay.
      await imagesPromise;

      // Only fade out after the StudyResult DOM is actually rendered and painted.
      await waitForContentPaint(studyResultRef);

      // Then play the celebration "finishing" animation smoothly.
      setIsFinishingStudy(true);
      await new Promise(resolve => setTimeout(resolve, 520));
    } catch (error) {
      console.error("Error generating study content:", error);
      const message = error instanceof Error
        ? (error.name === 'AbortError' ? (genAbortRef.current?.byUser ? tx('Geração cancelada.') : 'A conexão demorou muito. Verifique sua internet e tente novamente.') : error.message)
        : "Não foi possível gerar o material.";
      toast(genAbortRef.current?.byUser ? { title: tx("Cancelado"), description: message } : { title: "Erro", description: message, variant: "destructive" });
      setStudyContent(null);
    } finally {
      setIsLoading(false);
      setIsFinishingStudy(false);
    }
  };

  submitRef.current = handleSubmit;

  const openWorkspaceTab = useCallback((tab: string) => {
    setIntroOpen(false);
    setActiveTab(tab);
    window.setTimeout(() => {
      document.getElementById("study-workspace")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 100);
  }, []);

  const handleQuickSummary = useCallback((topic: string) => {
    setPresetTema(topic);
    setPresetModoResumo(true);
    openWorkspaceTab("study");
  }, [openWorkspaceTab]);

  const handleQuickPractice = useCallback((topic: string) => {
    setExercisePresetTema(topic);
    openWorkspaceTab("exercises");
  }, [openWorkspaceTab]);

  const handleQuickPlan = useCallback((topic: string) => {
    setPlanPreset({ tema: topic, dias: 7, id: Date.now() });
    openWorkspaceTab("plan");
  }, [openWorkspaceTab]);

  const handleQuickChat = (topic: string) =>
    chatFeature.guard(() => navigate("/chat-buddy", { state: { draft: t("quickActions.chatPrompt", { topic }) } }))();



  const handleExerciseSubmit = async (data: ExerciseFormData) => {
    if (!hasCredits) {
      toast({ title: t('credits.noCredits'), description: user ? t('credits.earnMore') : t('credits.signupForMore'), variant: 'destructive' });
      return;
    }
    setIsExerciseLoading(true);
    if (studyContent) {
      studyBackRef.current = { content: studyContent, tema: currentTema, aiImages, webImages };
      setHasStudyBack(true);
    } else if (!exerciseContent) {
      studyBackRef.current = null;
      setHasStudyBack(false);
    }
    setExerciseContent(null);
    setStudyContent(null); // Clear study content so the view shifts to exercise
    setAiImages([]);
    setWebImages([]);

    try {
      const { supabase } = await import('@/integrations/supabase/client');
      const { data: sessionData } = await supabase.auth.getSession();
      
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (sessionData.session?.access_token) {
        headers.Authorization = `Bearer ${sessionData.session.access_token}`;
      }

      const controller = new AbortController();
      genAbortRef.current = { controller, byUser: false };
      const timeoutId = setTimeout(() => controller.abort(), 120000);

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-exercises`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            tema: data.tema, nivel: data.nivel,
            quantidade: data.quantidade, dificuldade: data.dificuldade,
            idioma: i18n.language,
            imagemBase64: data.imagemBase64,
            perfil: aiProfile(),
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Erro desconhecido" }));
        if (response.status === 429) {
          const retryAfter = Number(response.headers.get("retry-after")) || 60;
          triggerRateLimit(retryAfter);
          throw new Error("Limite de requisições excedido. Aguarde alguns instantes.");
        }
        if (response.status === 402) throw new Error("Créditos insuficientes.");
        throw new Error(errorData.error || "Erro ao gerar exercícios");
      }

      const content = normalizeExercises(await response.json());
      if (!content) {
        throw new Error("Os exercícios gerados estão incompletos. Tente novamente.");
      }

      // Set content first (renders behind overlay), then play finish animation
      setExerciseContent(content);
      contentLanguageRef.current = i18n.language;
      await consumeCredit();
      saveToHistory("exercise", data.tema, data.nivel, content, { quantidade: data.quantidade, dificuldade: data.dificuldade });

      toast({
        title: t('generate.exercisesSuccess'),
        description: t('generate.exercisesSuccessDesc'),
      });
      trackMission("exercise");
      // Trigger achievement
      checkAndUnlock('generate_quiz');
      
      // Only fade out after the ExerciseResult DOM is actually rendered and painted.
      await waitForContentPaint(exerciseResultRef);

      // Trigger finishing animation while content is already rendered behind
      setIsFinishingExercise(true);
      await new Promise(resolve => setTimeout(resolve, 520));

      fetchImages(data.tema, data.nivel);
    } catch (error) {
      console.error("Error generating exercises:", error);
      const message = error instanceof Error
        ? (error.name === 'AbortError' ? (genAbortRef.current?.byUser ? tx('Geração cancelada.') : 'A conexão demorou muito. Verifique sua internet e tente novamente.') : error.message)
        : "Não foi possível gerar os exercícios.";
      toast(genAbortRef.current?.byUser ? { title: tx("Cancelado"), description: message } : { title: "Erro", description: message, variant: "destructive" });
      setExerciseContent(null);
      if (studyBackRef.current) backToStudy(); // falhou: volta para o conteúdo em vez da página inicial
    } finally {
      setIsExerciseLoading(false);
      setIsFinishingExercise(false);
    }
  };

  const handlePlanSubmit = async (data: StudyPlanFormData) => {
    if (!hasCredits) {
      toast({ title: t('credits.noCredits'), description: user ? t('credits.earnMore') : t('credits.signupForMore'), variant: 'destructive' });
      return;
    }
    setIsPlanLoading(true);
    setPlanContent(null);
    setCurrentPlanTema(data.tema);

    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (sessionData.session?.access_token) {
        headers.Authorization = `Bearer ${sessionData.session.access_token}`;
      }

      const controller = new AbortController();
      genAbortRef.current = { controller, byUser: false };
      const timeoutId = setTimeout(() => controller.abort(), 120000);

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-study-plan`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            tema: data.tema, nivel: data.nivel, dias: data.dias,
            duvidas: data.duvidas, idioma: i18n.language,
            perfil: aiProfile(),
          }),
          signal: controller.signal,
        }
      );
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({ error: "Erro desconhecido" }));
        if (response.status === 429) {
          const retryAfter = Number(response.headers.get("retry-after")) || 60;
          triggerRateLimit(retryAfter);
          throw new Error("Limite de requisições excedido. Aguarde alguns instantes.");
        }
        if (response.status === 402) throw new Error("Créditos insuficientes.");
        throw new Error(errorData.error || "Erro ao gerar roteiro");
      }

      const planoEstudo = normalizePlan((await response.json())?.planoEstudo);
      if (!planoEstudo) {
        throw new Error("O roteiro gerado está incompleto. Tente novamente.");
      }
      const content: StudyPlanContent = { planoEstudo };

      setPlanContent(content);
      await consumeCredit();
      saveToHistory("study", data.tema, data.nivel, content, { kind: "plan", dias: data.dias });

      // Only fade out after the StudyPlanSection DOM is actually rendered and painted.
      await waitForContentPaint(planResultRef);

      setIsFinishingPlan(true);
      await new Promise(resolve => setTimeout(resolve, 520));

      toast({ title: t('planForm.success'), description: t('planForm.successDesc') });
      checkAndUnlock('generate_study');
    } catch (error) {
      console.error("Error generating plan:", error);
      const message = error instanceof Error
        ? (error.name === 'AbortError' ? (genAbortRef.current?.byUser ? tx('Geração cancelada.') : 'A conexão demorou muito. Verifique sua internet e tente novamente.') : error.message)
        : "Não foi possível gerar o roteiro.";
      toast(genAbortRef.current?.byUser ? { title: tx("Cancelado"), description: message } : { title: "Erro", description: message, variant: "destructive" });
      setPlanContent(null);
    } finally {
      setIsPlanLoading(false);
      setIsFinishingPlan(false);
    }
  };

  function backToStudy() {
    const back = studyBackRef.current;
    if (!back) return false;
    studyBackRef.current = null;
    setHasStudyBack(false);
    setExerciseContent(null);
    setStudyContent(back.content);
    setCurrentTema(back.tema);
    setAiImages(back.aiImages);
    setWebImages(back.webImages);
    window.scrollTo({ top: 0, behavior: "auto" });
    return true;
  }

  const handleReset = () => {
    if (exerciseContent && backToStudy()) return;
    studyBackRef.current = null;
    setHasStudyBack(false);
    setStudyContent(null);
    setExerciseContent(null);
    setPlanContent(null);
    setCurrentTema("");
    setCurrentPlanTema("");
    setAiImages([]);
    setWebImages([]);
    setIntroOpen(!user);
  };

  const showingResult = studyContent || exerciseContent || planContent;
  const viewKey = showingResult ? (studyContent ? "study-result" : planContent ? "plan-result" : "exercise-result") : "form";

  // ---- Celular: topo mínimo, gaveta lateral e campo fixo embaixo (o PC não usa nada disto) ----
  const isMobile = useIsMobile();
  const location = useLocation();
  const { profile } = useProfile();
  const firstName = (profile?.display_name || user?.email?.split("@")[0] || "").split(" ")[0];
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [mobileMode, setMobileMode] = useState<MobileMode>(() => (getSettings().studyGenEnabled ? "study" : "exercises"));
  const [mobileDraft, setMobileDraft] = useState("");
  const [mobilePanel, setMobilePanel] = useState<MobilePanel | "form" | null>(null);

  const homeToolAvailable = (tool: HomeTool) =>
    tool === "study" ? settings.studyGenEnabled
      : tool === "exercises" ? settings.exercisesEnabled && exercisesFeature.visible
      : tool === "ask" ? chatFeature.visible
      : tool === "trail" ? trailFeature.visible
      : tabFeature(tool)?.visible ?? true;

  const mobileModes = [
    settings.studyGenEnabled && { mode: "study" as const, label: tx("Estudar") },
    settings.studyGenEnabled && { mode: "video" as const, label: tx("Videoaula") },
    settings.exercisesEnabled && exercisesFeature.visible && { mode: "exercises" as const, label: tx("Exercícios") },
    planFeature.visible && { mode: "plan" as const, label: tx("Roteiro") },
    chatFeature.visible && { mode: "chat" as const, label: t("chatBuddy.short", "Perguntar") },
  ].filter(Boolean) as { mode: MobileMode; label: string }[];

  /** Novo estudo: volta para a tela vazia, sem passar pelo "voltar ao conteúdo". */
  const startFresh = useCallback(() => {
    studyBackRef.current = null;
    setHasStudyBack(false);
    setStudyContent(null);
    setExerciseContent(null);
    setPlanContent(null);
    setCurrentTema("");
    setCurrentPlanTema("");
    setAiImages([]);
    setWebImages([]);
    window.scrollTo({ top: 0, behavior: "auto" });
  }, []);

  const changeMobileMode = (m: MobileMode) => {
    const gate = m === "exercises" ? exercisesFeature : m === "plan" ? planFeature : m === "chat" ? chatFeature : null;
    (gate ? gate.guard(() => setMobileMode(m)) : () => setMobileMode(m))();
  };

  const submitMobile = (text: string) => {
    const tema = text.trim();
    if (!tema) return;
    const clearDraft = () => { if (hasCredits) setMobileDraft(""); };
    if (mobileMode === "exercises") {
      exercisesFeature.guard(() => { clearDraft(); handleExerciseSubmit({ tema, nivel: quickLevel(), quantidade: 5, dificuldade: "variado" }); })();
    } else if (mobileMode === "plan") {
      planFeature.guard(() => { clearDraft(); handlePlanSubmit({ tema, nivel: quickLevel(), dias: 7, duvidas: "" }); })();
    } else if (mobileMode === "chat") {
      chatFeature.guard(() => navigate("/chat-buddy", { state: { draft: tema, autoSend: true } }))();
    } else {
      clearDraft();
      requestVideo(mobileMode === "video" ? tema : null);
      handleSubmit({ tema, nivel: quickLevel(), duvidas: "" });
    }
  };

  const openHistoryEntry = useCallback(async (entry: RecentEntry) => {
    const full = await fetchHistoryContent(entry.id);
    if (entry.type === "chat") {
      navigate("/chat-buddy", { state: { messages: full?.content?.messages || [], historyId: entry.id } });
      return;
    }
    if (!full?.content) {
      toast({ title: t("premium.error"), description: tx("Não foi possível abrir este item."), variant: "destructive" });
      return;
    }
    startFresh();
    if (full.type === "exercise") {
      setExerciseContent(full.content);
    } else if (full.content.planoEstudo) {
      setPlanContent(full.content);
      setCurrentPlanTema(full.topic);
    } else {
      setStudyContent(full.content);
      setCurrentTema(full.topic);
    }
  }, [navigate, startFresh, t, toast]);

  // A gaveta do Chat Buddy volta para cá pedindo um modo, um painel ou um item do histórico.
  useEffect(() => {
    const st = location.state as { mobileMode?: MobileMode; mobilePanel?: MobilePanel; openEntry?: RecentEntry; examStudy?: { mode: "study" | "exercises"; topic: string } } | null;
    if (!st || !(st.mobileMode || st.mobilePanel || st.openEntry || st.examStudy)) return;
    if (st.mobileMode) setMobileMode(st.mobileMode);
    if (st.mobilePanel) setMobilePanel(st.mobilePanel);
    if (st.openEntry) void openHistoryEntry(st.openEntry);
    if (st.examStudy) {
      // "Estudar agora" do calendário: deixa o tema preenchido na ferramenta certa, sem gastar crédito sozinho.
      const { mode, topic } = st.examStudy;
      setMobileMode(mode);
      setMobileDraft(topic);
      setSimpleChoice(mode);
      if (mode === "study") { setPresetTema(topic); setPresetModoResumo(false); } else setExercisePresetTema(topic);
      openWorkspaceTab(mode);
    }
    navigate(location.pathname, { replace: true, state: null });
  }, [location.state, location.pathname, navigate, openHistoryEntry, openWorkspaceTab]);

  const practiceOnMobile = (tema: string) => {
    setExercisePresetTema(tema);
    setMobileMode("exercises");
    setMobilePanel("form");
  };

  const mobileTitle = studyContent ? currentTema : planContent ? currentPlanTema : exerciseContent ? t("tabs.exercises") : "Learn Buddy";
  const mobileGreeting = (() => {
    const h = new Date().getHours();
    return h < 5 ? "Estudando de madrugada" : h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  })();
  const mobileChips = [t("home.chip1", "Fotossíntese"), t("home.chip2", "Revolução Francesa"), t("home.chip3", "Equação do 2º grau"), t("home.chip4", "Tabela periódica"), t("home.chip5", "Present Perfect")];
  const mobilePlaceholder =
    mobileMode === "chat" ? t("chatBuddy.placeholder", "Pergunte qualquer coisa…")
    : mobileMode === "exercises" ? tx("Tema dos exercícios…")
    : mobileMode === "plan" ? tx("Tema do roteiro…")
    : tx("Digite um tema para estudar…");

  // SEO dinâmico: resultados de estudo viram páginas ricas e indexáveis
  const seoProps = (() => {
    const clean = (s: string) => s.replace(/\s+/g, " ").trim();
    const cut = (s: string, n = 155) => (s.length > n ? `${clean(s).slice(0, n - 1)}…` : clean(s));

    if (studyContent && currentTema) {
      const resumo = clean(studyContent.resumo?.conteudo || studyContent.objetivo?.conteudo || "");
      const topics = (studyContent.demonstracoes?.passos || []).map((p) => p.titulo).filter(Boolean);
      const description = cut(
        resumo || `Resumo completo, exemplos práticos, exercícios e mapa mental sobre ${currentTema}.`
      );
      return {
        title: `${clean(currentTema)} — Resumo, Exemplos e Exercícios | Studdy Buddy`,
        description,
        path: "/",
        type: "article",
        keywords: [currentTema, "resumo", "exercícios resolvidos", "mapa mental", "estudar com IA", "Studdy Buddy", ...topics.slice(0, 5)].join(", "),
        jsonLd: {
          "@context": "https://schema.org",
          "@type": "LearningResource",
          name: `${clean(currentTema)} — material de estudo`,
          description,
          inLanguage: "pt-BR",
          learningResourceType: ["Resumo", "Exercícios", "Mapa mental"],
          educationalLevel: currentNivel || "medio",
          about: { "@type": "Thing", name: clean(currentTema) },
          teaches: topics.slice(0, 8),
          isAccessibleForFree: true,
          publisher: { "@type": "Organization", name: "Studdy Buddy", url: "https://studdybuddy.com.br" },
          hasPart: (studyContent.exercicios?.lista || []).slice(0, 5).map((ex) => ({
            "@type": "Question",
            name: clean(ex.pergunta),
            acceptedAnswer: { "@type": "Answer", text: cut(ex.resposta || ex.explicacao || "", 300) },
          })),
        } as Record<string, unknown>,
      };
    }

    if (planContent && currentPlanTema) {
      return {
        title: `Plano de estudos de ${clean(currentPlanTema)} | Studdy Buddy`,
        description: cut(`Cronograma de estudos personalizado e gratuito sobre ${currentPlanTema}, com metas diárias, tarefas e checkpoints.`),
        path: "/",
        type: "article",
        keywords: `${currentPlanTema}, plano de estudos, cronograma, rotina de estudo, Studdy Buddy`,
      };
    }

    return {
      title: "Learn Buddy – Estude com IA grátis",
      description:
        "Plataforma 100% gratuita para estudar com IA: resumos, exercícios corrigidos, mapas mentais e plano de estudos personalizado.",
      path: "/",
    };
  })();


  return (
    <div className="min-h-screen bg-background overflow-x-hidden md:flex md:flex-col">
      <SEO {...seoProps} />
      {/* Header */}
      <header className="sticky top-0 z-50 hidden border-b border-border bg-background/80 backdrop-blur-md md:block">
        <div className="container mx-auto px-3 sm:px-4 py-2 sm:py-4 min-[1800px]:max-w-[1680px] min-[2300px]:max-w-[2080px] min-[3000px]:max-w-[2700px]">
          <div className="flex items-center justify-between">
            <a
              href="/"
              aria-label="Learn Buddy - Voltar para a página inicial"
              className="flex items-center gap-3 rounded-xl transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <img src={learnBuddyLogo} alt="Learn Buddy" width="40" height="40" className="h-10 w-10 rounded-xl object-cover" loading="eager" />
              <div className="hidden sm:block">
                <span className="block font-display text-xl font-bold leading-tight text-foreground">Learn Buddy</span>
                <p className="text-xs font-medium text-muted-foreground"><span className="text-primary">{t('header.subtitle')}</span></p>
              </div>
            </a>
            <div className="flex items-center gap-2">
              <AnimatePresence>
                {showingResult && (
                  <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.2 }}
                  >
                    <Button variant="ghost" onClick={handleReset} className="gap-2">
                      <ArrowLeft className="h-4 w-4" />
                      {exerciseContent && hasStudyBack ? tx("Voltar ao conteúdo") : t('header.back')}
                    </Button>
                  </motion.div>
                )}
              </AnimatePresence>
              {!showingResult && <HeaderBuddy />}
              <StudyProfileChip />
              <CreditsDisplay />
              <LanguageSelector />
              {deferredReady && (
                <Suspense fallback={null}>
                  <SupportChat />
                </Suspense>
              )}
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      {/* Floating Actions - Study Groups & Install */}
      {deferredReady && (
        <Suspense fallback={null}>
          <FloatingActions showSideActions={Boolean(showingResult)} mobileDock={false} />
        </Suspense>
      )}

      <MobileTopBar
        title={mobileTitle}
        onMenu={() => setDrawerOpen(true)}
        onNew={startFresh}
        newLabel={tx("Novo estudo")}
        extra={
          <>
            <StudyProfileChip className="mr-1" />
            {!user && (
              <button type="button" onClick={() => navigate("/auth")} className="h-9 shrink-0 rounded-full bg-foreground px-3.5 text-[13px] font-semibold text-background">
                {t("auth.login")}
              </button>
            )}
          </>
        }
      />

      <main className="container mx-auto px-3 py-4 sm:px-4 sm:py-8 md:flex-1 md:py-12 min-[1800px]:max-w-[1680px] min-[2300px]:max-w-[2080px] min-[3000px]:max-w-[2700px]">
        <AnimatePresence mode="wait">
          {!showingResult && isMobile ? (
            <motion.div
              key="mobile-home"
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="mobile-home flex min-h-[calc(100dvh-5.5rem)] flex-col pb-52"
            >
              <div className="space-y-3 empty:hidden">
                <Suspense fallback={null}><UpdateNoticeBanner /></Suspense>
                <Suspense fallback={null}><EngineNoticeBanner /></Suspense>
                <Suspense fallback={null}><BuddyGiftBanner /></Suspense>
                <Suspense fallback={null}><EventBuddyBanner /></Suspense>
              </div>
              {uiMode !== "complete" ? (
              <div className="flex flex-1 flex-col justify-center px-1 py-6">
                <SimpleHome
                  compact
                  level={uiMode}
                  isAvailable={homeToolAvailable}
                  choice={null}
                  onBack={() => {}}
                  onChoose={(c) => {
                    if (c === "ask") chatFeature.guard(() => navigate("/chat-buddy"))();
                    else if (c === "exams") navigate("/calendario");
                    else if (c === "trail") window.dispatchEvent(new CustomEvent("open_progress_trail"));
                    else if (c === "progress") setMobilePanel("account");
                    else if (c === "history") historyFeature.guard(() => setMobilePanel("history"))();
                    else if (c === "exercises") exercisesFeature.guard(() => { changeMobileMode("exercises"); setMobilePanel("form"); })();
                    else if (c === "plan") planFeature.guard(() => { changeMobileMode("plan"); setMobilePanel("form"); })();
                    else { changeMobileMode("study"); setMobilePanel("form"); }
                  }}
                  extra={uiMode === "balanced" ? (
                    <button
                      type="button"
                      onClick={() => setMobilePanel("today")}
                      className="mx-auto flex min-h-11 items-center gap-1.5 rounded-full bg-muted/70 px-4 text-[13px] font-medium text-foreground/80 active:bg-muted"
                    >
                      <CalendarDays className="h-3.5 w-3.5" />{tx("Seu dia")}
                    </button>
                  ) : undefined}
                />
              </div>
              ) : (
              <div className="flex flex-1 flex-col items-center justify-center gap-3 px-3 py-10 text-center">
                <img src={learnBuddyLogo} alt="" width="56" height="56" className="h-14 w-14 rounded-2xl object-cover" />
                <p className="text-sm text-muted-foreground">
                  {user ? `${tx(mobileGreeting)}${firstName ? `, ${firstName}` : ""}` : tx("Grátis para começar · feito para estudantes")}
                </p>
                <h1 className="text-balance font-display text-[26px] font-semibold leading-tight text-foreground">
                  {tx("O que vamos estudar hoje?")}
                </h1>
                <button
                  type="button"
                  onClick={() => setMobilePanel("today")}
                  className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-muted/70 px-3.5 py-1.5 text-[13px] font-medium text-foreground/80 active:bg-muted"
                >
                  <CalendarDays className="h-3.5 w-3.5" />{tx("Seu dia")}
                </button>
              </div>
              )}
            </motion.div>
          ) : !showingResult ? (
            <motion.div
              key="form-view"
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className={`mx-auto space-y-8 ${introOpen ? "max-w-3xl xl:max-w-5xl 2xl:max-w-[1360px] min-[1800px]:max-w-[1520px] min-[2300px]:max-w-[1900px] min-[3000px]:max-w-[2500px]" : "max-w-2xl lg:max-w-6xl 2xl:max-w-7xl min-[1800px]:max-w-[1600px] min-[2300px]:max-w-[2000px] min-[3000px]:max-w-[2600px]"}`}
            >
              {/* Update Notice Banner */}
              <Suspense fallback={null}><UpdateNoticeBanner /></Suspense>

              {/* Engine Notice Banner */}
              <Suspense fallback={null}><EngineNoticeBanner /></Suspense>

              {/* Presente de Buddy para todos (o servidor decide o dia) */}
              <Suspense fallback={null}><BuddyGiftBanner /></Suspense>

              {/* Buddy de evento: só na época de cada evento */}
              <Suspense fallback={null}><EventBuddyBanner /></Suspense>

              {introOpen && uiMode === "complete" ? (
                <>
                  <IntroScreen
                    onSubmitTopic={handlePickTopic}
                    onExplore={() => setIntroOpen(false)}
                    onPractice={() => openWorkspaceTab("exercises")}
                  />
                  <div className="pb-8" />
                </>

              ) : uiMode !== "complete" ? (
                <SimpleHome
                  level={uiMode}
                  isAvailable={homeToolAvailable}
                  choice={simpleChoice}
                  onBack={() => setSimpleChoice(null)}
                  onChoose={(c) => {
                    if (c === "ask") chatFeature.guard(() => navigate("/chat-buddy"))();
                    else if (c === "exams") navigate("/calendario");
                    else if (c === "trail") window.dispatchEvent(new CustomEvent("open_progress_trail"));
                    else (tabFeature(c)?.guard(() => setSimpleChoice(c)) ?? (() => setSimpleChoice(c)))();
                  }}
                  onTopic={(tema, video) => { requestVideo(video ? tema : null); handleSubmit({ tema, nivel: quickLevel(), duvidas: "" }); }}
                  extra={uiMode === "balanced" ? (
                    <div className="space-y-6 pt-2">
                      <TodayPanel />
                      <Suspense fallback={null}>
                        <DailyReviewCard
                          onReview={(tema) => exercisesFeature.guard(() => {
                            setExercisePresetTema(tema);
                            setSimpleChoice("exercises");
                            window.scrollTo({ top: 0 });
                          })()}
                        />
                      </Suspense>
                    </div>
                  ) : undefined}
                >
                  {simpleChoice === "study" ? (
                    <div className="workspace-panel">
                      <StudyForm onSubmit={handleSubmit} isLoading={isLoading} presetTema={presetTema} presetModoResumo={presetModoResumo} />
                    </div>
                  ) : simpleChoice === "exercises" ? (
                    <div className="workspace-panel">
                      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                        <ExerciseForm key={exercisePresetTema ?? 'blank'} onSubmit={handleExerciseSubmit} isLoading={isExerciseLoading} presetTema={exercisePresetTema} />
                      </Suspense>
                    </div>
                  ) : simpleChoice === "plan" ? (
                    <div className="workspace-panel">
                      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                        <StudyPlanForm onSubmit={handlePlanSubmit} isLoading={isPlanLoading} />
                      </Suspense>
                    </div>
                  ) : simpleChoice === "history" ? (
                    <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                      <HistoryTab
                        onViewStudy={(content, topic) => {
                          setStudyContent(content);
                          setCurrentTema(topic);
                        }}
                        onViewExercise={(content) => setExerciseContent(content)}
                      />
                    </Suspense>
                  ) : simpleChoice === "progress" ? (
                    <div className="space-y-6">
                      <TodayPanel />
                      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                        <AccountPanel onCreateExam={handleExerciseSubmit} isCreatingExam={isExerciseLoading} />
                      </Suspense>
                    </div>
                  ) : null}
                </SimpleHome>
              ) : (
              <>
              <div className="home-grid flex flex-col gap-8 lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(340px,400px)] min-[1800px]:grid-cols-[minmax(0,1fr)_440px] min-[2300px]:grid-cols-[minmax(0,1fr)_500px] min-[3000px]:grid-cols-[minmax(0,1fr)_620px] min-[1800px]:gap-x-14 lg:grid-rows-[auto_1fr] lg:items-start lg:gap-x-10">
              <div className="home-hero min-w-0 space-y-8 lg:col-start-1 lg:row-start-1">
              {/* Promo Banners (admin-managed) */}
              {deferredReady && <Suspense fallback={null}><PromoBanners /></Suspense>}

              {/* Hero */}
              <Hero onPickTopic={handlePickTopic} />
              </div>

              {/* Coluna lateral no PC: progresso do dia, revisão e modo prova */}
              <aside className="min-w-0 space-y-8 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:space-y-6">
              {/* Progresso do dia: sequência, meta e rotina */}
              <TodayPanel side />

              {/* Prova social (no PC fica fora da coluna lateral, para não poluir) */}
              {deferredReady && uiMode === "complete" && (
                <div className="lg:hidden">
                  <Suspense fallback={null}>
                    <SocialProof />
                  </Suspense>
                </div>
              )}


              {/* Revisão e modo prova: quando os dois estão vazios, o espaço de estudo ocupa a largura toda (ver .home-grid) */}
              <div className="side-extra space-y-8 lg:space-y-6">
              {/* Revisão espaçada */}
              <Suspense fallback={null}>
                <DailyReviewCard
                  onReview={(tema) => {
                    setExercisePresetTema(tema);
                    setActiveTab("exercises");
                  }}
                />
              </Suspense>

              {/* Modo Prova (simulados): só na interface completa */}
              {uiMode === "complete" && (
              <Suspense fallback={null}>
                <ExamModeCard
                  onTrain={(tema) => {
                    setExercisePresetTema(tema);
                    setActiveTab("exercises");
                  }}
                />
              </Suspense>
              )}
              </div>

              </aside>

              <div className="home-work min-w-0 lg:col-start-1 lg:row-start-2">
              {/* Tabs */}
              <Tabs id="study-workspace" value={activeTab} onValueChange={(v) => (v === "pro" ? navigate("/pro") : (tabFeature(v)?.guard(() => setActiveTab(v)) ?? (() => setActiveTab(v)))())} className="w-full scroll-mt-24">
                <div className="mb-3 flex items-end justify-between gap-3">
                  <div>
                    <h2 className="font-display text-xl font-bold sm:text-2xl">{t("workspace.title", "Seu espaço de estudo")}</h2>
                    <p className="text-sm text-muted-foreground">{t("workspace.subtitle", "Escolha o que fazer e digite o tema.")}</p>
                  </div>
                  {chatFeature.visible && <button
                    type="button"
                    onClick={chatFeature.guard(() => navigate("/chat-buddy"))}
                    className="hidden shrink-0 items-center gap-1.5 rounded-full border border-secondary/40 bg-secondary/10 px-3 py-1.5 text-xs font-semibold text-secondary transition-colors hover:bg-secondary/20 sm:inline-flex"
                  >
                    <MessageCircle className="h-3.5 w-3.5" /> {t("workspace.chat", "Prefere conversar?")}
                  </button>}
                </div>
                <TabsList className="workspace-tabs h-auto w-full justify-start gap-1 overflow-x-auto rounded-2xl p-1.5 lg:[&>*]:gap-1.5 lg:[&>*]:px-2 lg:[&>*]:text-[13px] 2xl:[&>*]:px-3 2xl:[&>*]:text-sm">
                  {settings.studyGenEnabled && (
                    <TabsTrigger value="study" className="workspace-tab"><BookOpen className="h-4 w-4" /><span>{t('tabs.study')}</span></TabsTrigger>
                  )}
                  {settings.exercisesEnabled && (
                    <TabsTrigger value="exercises" className="workspace-tab"><PenTool className="h-4 w-4" /><span>{t('tabs.exercises')}</span></TabsTrigger>
                  )}
                  <TabsTrigger value="plan" className="workspace-tab"><CalendarDays className="h-4 w-4" /><span>{t('tabs.plan')}</span></TabsTrigger>
                  <TabsTrigger value="history" className="workspace-tab"><History className="h-4 w-4" /><span>{t('tabs.history')}</span></TabsTrigger>
                  <TabsTrigger value="account" className="workspace-tab"><BarChart3 className="h-4 w-4" /><span>{t('tabs.account', 'Conta')}</span></TabsTrigger>
                  <TabsTrigger value="why" className="workspace-tab"><Award className="h-4 w-4" /><span>{tx("Diferencial")}</span></TabsTrigger>
                  <TabsTrigger value="pro" aria-label={t("proHub.tab")} className="workspace-tab workspace-tab--pro"><Crown className="h-4 w-4" /><span>Pro</span></TabsTrigger>
                </TabsList>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeTab}
                    variants={tabContentVariants}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    className="mt-6"
                  >
                    {activeTab === "study" ? (
                      <div className="workspace-panel">
                        <StudyForm onSubmit={handleSubmit} isLoading={isLoading} presetTema={presetTema} presetModoResumo={presetModoResumo} />
                      </div>
                    ) : activeTab === "exercises" ? (
                      <div className="workspace-panel">
                        <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                          <ExerciseForm key={exercisePresetTema ?? 'blank'} onSubmit={handleExerciseSubmit} isLoading={isExerciseLoading} presetTema={exercisePresetTema} />
                        </Suspense>
                      </div>
                    ) : activeTab === "plan" ? (
                      <div className="workspace-panel">
                        <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                          <StudyPlanForm
                            key={planPreset?.id ?? "blank"}
                            onSubmit={handlePlanSubmit}
                            isLoading={isPlanLoading}
                            presetTema={planPreset?.tema}
                            presetDias={planPreset?.dias}
                          />
                        </Suspense>
                      </div>
                    ) : activeTab === "why" ? (
                      <div className="workspace-panel">
                        <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                          <DifferentialTab onStart={() => setActiveTab(settings.studyGenEnabled ? "study" : settings.exercisesEnabled ? "exercises" : "plan")} />
                        </Suspense>
                      </div>
                    ) : activeTab === "pro" ? (
                      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}><ProBenefitsTab /></Suspense>
                    ) : activeTab === "stats" || activeTab === "account" ? (
                      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                        <AccountPanel onCreateExam={handleExerciseSubmit} isCreatingExam={isExerciseLoading} />
                      </Suspense>

                    ) : (

                      <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
                        <HistoryTab
                          onViewStudy={(content, topic) => {
                            setStudyContent(content);
                            setCurrentTema(topic);
                          }}
                          onViewExercise={(content) => {
                            setExerciseContent(content);
                          }}
                        />
                      </Suspense>
                    )}
                  </motion.div>
                </AnimatePresence>
              </Tabs>
              </div>
              </div>

              {/* Feature Banner Carousel (só na interface completa) */}
              {uiMode !== "complete" ? null : deferredReady ? (
                <Suspense fallback={<div className="h-32 animate-pulse rounded-xl bg-muted" />}><FeatureCarousel /></Suspense>
              ) : (
                <div className="h-32 rounded-xl bg-muted/40" />
              )}

              <div className="pt-4">
                {deferredReady && (
                  <Suspense fallback={<div className="min-h-[200px] rounded-xl bg-muted/20" />}>
                    <ProHomePanel fallback={<PlanComparison />} />
                  </Suspense>
                )}
              </div>

              </>
              )}

            </motion.div>
          ) : studyContent ? (
            <motion.div
              ref={studyResultRef}
              key="study-result"
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="mx-auto max-w-4xl relative lb-expand-container"
            >
              <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-muted" />}>
                <StudyResult
                  content={studyContent}
                  tema={currentTema}
                  nivel={currentNivel}
                  aiImages={aiImages}
                  webImages={webImages}
                  imagesLoading={imagesLoading}
                  onGenerateExercise={(taskDescription) => {
                    handleExerciseSubmit({
                      tema: taskDescription,
                      nivel: quickLevel(),
                      quantidade: 5,
                      dificuldade: "variado",
                    });
                  }}
                  isGeneratingExercise={isExerciseLoading}
                />
              </Suspense>
              {/* Chat de continuação sobre o estudo gerado */}
              <div id="study-chat" className="scroll-mt-28" />
              <Suspense fallback={null}>
                <StudyChat
                  tema={currentTema}
                  contexto={[
                    studyContent.objetivo?.conteudo,
                    studyContent.resumo?.conteudo,
                    (studyContent.demonstracoes?.passos ?? [])
                      .map((p) => `${p.titulo}: ${p.conceito}`)
                      .join("\n"),
                  ]
                    .filter(Boolean)
                    .join("\n\n")}
                />
              </Suspense>

              <Suspense fallback={null}><ContentFeedback key={`study-${currentTema}`} tool="study" topic={currentTema} /></Suspense>

              {/* Ads accompany a finished, substantial lesson — never forms or navigation. */}
              {siteSettings.ads.studyResult && studyContent.demonstracoes?.passos?.length > 0 && studyContent.resumo?.conteudo && (
                <div className="mt-8">
                  <Suspense fallback={null}><AdSenseSlot variant="card" /></Suspense>
                </div>
              )}

            </motion.div>
          ) : exerciseContent ? (
            <motion.div
              ref={exerciseResultRef}
              key="exercise-result"
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="mx-auto max-w-4xl relative lb-expand-container"
            >
              {hasStudyBack && (
                <button type="button" onClick={() => backToStudy()} className="mb-4 inline-flex items-center gap-2 rounded-full bg-primary/10 px-4 py-2 text-sm font-semibold text-primary ring-1 ring-primary/30 transition hover:bg-primary/15">
                  <ArrowLeft className="h-4 w-4" />{tx("Voltar ao conteúdo de {tema}").replace("{tema}", studyBackRef.current?.tema || "")}
                </button>
              )}
              <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-muted" />}>
                <ExerciseResult
                  content={exerciseContent}
                  aiImages={aiImages}
                  webImages={webImages}
                  imagesLoading={imagesLoading}
                />
              </Suspense>

              <Suspense fallback={null}><ContentFeedback key={`ex-${exerciseContent.titulo}`} tool="exercises" topic={exerciseContent.titulo} /></Suspense>

              {/* Um anúncio só depois de uma lista de exercícios completa, longe dos botões. */}
              {siteSettings.ads.exerciseResult && (exerciseContent.exercicios?.length ?? 0) >= 3 && (
                <div className="mt-10">
                  <Suspense fallback={null}><AdSenseSlot variant="card" /></Suspense>
                </div>
              )}
            </motion.div>
          ) : planContent ? (
            <motion.div
              ref={planResultRef}
              key="plan-result"
              variants={pageVariants}
              initial="initial"
              animate="animate"
              exit="exit"
              className="mx-auto max-w-4xl relative lb-expand-container"
            >
              <Suspense fallback={<div className="h-80 animate-pulse rounded-xl bg-muted" />}>
                <StudyPlanSection
                  data={planContent.planoEstudo}
                  hideNumberPrefix
                  onGenerateExercise={(taskDescription) => {
                    handleExerciseSubmit({
                      tema: taskDescription,
                      nivel: quickLevel(),
                      quantidade: 5,
                      dificuldade: "variado",
                    });
                  }}
                  isGeneratingExercise={isExerciseLoading}
                />
              </Suspense>
              <Suspense fallback={null}>
                <ContentFeedback key={`plan-${currentPlanTema}`} tool="plan" topic={currentPlanTema || planContent.planoEstudo.titulo} />
              </Suspense>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>

      {/* Fullscreen generating overlays */}
      <AnimatePresence>
        {isLoading && (
          <Suspense fallback={null}>
            <GeneratingOverlay type="study" isFinishing={isFinishingStudy} onCancel={cancelGeneration} />
          </Suspense>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isPlanLoading && (
          <Suspense fallback={null}>
            <GeneratingOverlay type="study" isFinishing={isFinishingPlan} onCancel={cancelGeneration} />
          </Suspense>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {isExerciseLoading && (
          <Suspense fallback={null}>
            <GeneratingOverlay type="exercise" isFinishing={isFinishingExercise} onCancel={cancelGeneration} />
          </Suspense>
        )}
      </AnimatePresence>

      {/* Fixed fullscreen translating overlay */}
      <AnimatePresence>
        {isTranslating && (
          <motion.div
            key="translating-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="fixed inset-0 z-[100] flex items-center justify-center"
            style={{ background: 'radial-gradient(ellipse at center, hsl(var(--background) / 0.97) 0%, hsl(var(--background) / 0.85) 60%, hsl(var(--background) / 0.7) 100%)' }}
          >
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ type: "spring", stiffness: 180, damping: 18 }}
              className="flex flex-col items-center gap-8"
            >
              {/* Outer glow */}
              <div className="relative flex items-center justify-center">
                <motion.div
                  animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.15, 0.3] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                  className="absolute h-36 w-36 rounded-full bg-primary/20 blur-xl"
                />

                {/* Outer ring */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 4, repeat: Infinity, ease: "linear" }}
                  className="absolute h-28 w-28 rounded-full border-[3px] border-transparent border-t-primary border-r-primary/30"
                />

                {/* Middle ring */}
                <motion.div
                  animate={{ rotate: -360 }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: "linear" }}
                  className="absolute h-20 w-20 rounded-full border-[3px] border-transparent border-b-secondary border-l-secondary/30"
                />

                {/* Inner ring */}
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1.8, repeat: Infinity, ease: "linear" }}
                  className="absolute h-12 w-12 rounded-full border-2 border-transparent border-t-accent border-r-accent/30"
                />

                {/* Center icon */}
                <motion.div
                  animate={{ scale: [1, 1.25, 1], rotate: [0, 10, -10, 0] }}
                  transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                  className="relative h-10 w-10 rounded-full bg-gradient-to-br from-primary via-secondary to-accent flex items-center justify-center shadow-lg"
                >
                  <Languages className="h-5 w-5 text-primary-foreground" />
                </motion.div>
              </div>

              {/* Animated text */}
              <div className="flex flex-col items-center gap-2">
                <div className="flex items-baseline gap-1">
                  <motion.span
                    animate={{ opacity: [0.6, 1, 0.6] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="text-lg font-bold text-foreground"
                  >
                    {t('header.translating', 'Traduzindo')}
                  </motion.span>
                  {[0, 0.3, 0.6].map((delay, i) => (
                    <motion.span
                      key={i}
                      animate={{ opacity: [0, 1, 0], y: [0, -4, 0] }}
                      transition={{ duration: 1, repeat: Infinity, delay, ease: "easeInOut" }}
                      className="text-xl font-bold text-primary"
                    >
                      .
                    </motion.span>
                  ))}
                </div>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 0.6 }}
                  transition={{ delay: 1 }}
                  className="text-xs text-muted-foreground"
                >
                  {t('header.translatingHint', 'Isso pode levar alguns segundos')}
                </motion.p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Avisos de "em desenvolvimento" das ferramentas (valem em todas as versões da tela) */}
      {chatFeature.dialog}{exercisesFeature.dialog}{planFeature.dialog}{historyFeature.dialog}

      {/* Pergunta do ano escolar no primeiro acesso (só uma vez) */}
      {deferredReady && <Suspense fallback={null}><WelcomeFlow /></Suspense>}

      {/* Celular: campo fixo, gaveta e folhas (no PC nada disso aparece) */}
      {isMobile && !showingResult && (
        <MobileComposer
          value={mobileDraft}
          onChange={setMobileDraft}
          mode={mobileMode}
          modes={mobileModes}
          onModeChange={changeMobileMode}
          onSubmit={submitMobile}
          onOpenOptions={() => (mobileMode === "chat"
            ? chatFeature.guard(() => navigate("/chat-buddy", { state: { draft: mobileDraft } }))()
            : setMobilePanel("form"))}
          placeholder={mobilePlaceholder}
          suggestions={mobileChips}
          busy={isLoading || isExerciseLoading || isPlanLoading}
        />
      )}
      {isMobile && (
        <MobileDrawer
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          onNewStudy={() => { startFresh(); setMobileMode("study"); }}
          onMode={(m) => { startFresh(); changeMobileMode(m); }}
          onPanel={(p) => setMobilePanel(p)}
          onOpenEntry={(entry) => void openHistoryEntry(entry)}
        />
      )}
      {isMobile && (
        <Sheet open={mobilePanel !== null} onOpenChange={(o) => { if (!o) setMobilePanel(null); }}>
          <SheetContent side="bottom" className="max-h-[92dvh] overflow-y-auto rounded-t-[28px] border-t-0 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-3 md:hidden">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-foreground/15" aria-hidden="true" />
            <SheetTitle className="mb-3 text-left font-display text-lg">
              {mobilePanel === "today" ? tx("Seu dia")
                : mobilePanel === "history" ? t("tabs.history")
                : mobilePanel === "account" ? t("tabs.account", "Conta")
                : mobileModes.find((m) => m.mode === mobileMode)?.label ?? t("tabs.study")}
            </SheetTitle>
            <SheetDescription className="sr-only">{tx("Mais opções")}</SheetDescription>
            <Suspense fallback={<div className="h-40 animate-pulse rounded-xl bg-muted" />}>
              {mobilePanel === "today" ? (
                <div className="space-y-6">
                  <TodayPanel />
                  <RewardedAdButton className="text-left" />
                  <DailyReviewCard onReview={practiceOnMobile} />
                  {uiMode === "complete" && <ExamModeCard onTrain={practiceOnMobile} />}
                  <BuddysBanner />
                  <StartGrid onPractice={() => { setMobileMode("exercises"); setMobilePanel("form"); }} />
                  <PromoBanners />
                  {uiMode === "complete" && <FeatureCarousel />}
                  <ProHomePanel fallback={<PlanComparison />} />
                  {uiMode === "complete" && <SocialProof />}
                </div>
              ) : mobilePanel === "history" ? (
                <HistoryTab
                  onViewStudy={(content, topic) => {
                    setMobilePanel(null);
                    startFresh();
                    if (content?.planoEstudo) { setPlanContent(content); setCurrentPlanTema(topic); }
                    else { setStudyContent(content); setCurrentTema(topic); }
                  }}
                  onViewExercise={(content) => { setMobilePanel(null); startFresh(); setExerciseContent(content); }}
                />
              ) : mobilePanel === "account" ? (
                <AccountPanel onCreateExam={(d) => { setMobilePanel(null); return handleExerciseSubmit(d); }} isCreatingExam={isExerciseLoading} />
              ) : mobilePanel === "form" ? (
                mobileMode === "exercises" ? (
                  <ExerciseForm
                    key={exercisePresetTema ?? mobileDraft ?? "blank"}
                    onSubmit={(d) => { setMobilePanel(null); setMobileDraft(""); return handleExerciseSubmit(d); }}
                    isLoading={isExerciseLoading}
                    presetTema={exercisePresetTema ?? (mobileDraft.trim() || undefined)}
                  />
                ) : mobileMode === "plan" ? (
                  <StudyPlanForm
                    onSubmit={(d) => { setMobilePanel(null); setMobileDraft(""); return handlePlanSubmit(d); }}
                    isLoading={isPlanLoading}
                    presetTema={mobileDraft.trim() || undefined}
                  />
                ) : (
                  <StudyForm
                    onSubmit={(d) => { setMobilePanel(null); setMobileDraft(""); return handleSubmit(d); }}
                    isLoading={isLoading}
                    presetTema={mobileDraft.trim() || presetTema}
                    presetModoResumo={presetModoResumo}
                  />
                )
              ) : null}
            </Suspense>
          </SheetContent>
        </Sheet>
      )}

      {/* Rodapé no fim da tela (no celular os links ficam na gaveta). Sem resultado aberto, sobra
          espaço embaixo para a barra de ações não cobrir os links. */}
      <footer className={`hidden border-t border-border/60 pt-4 md:block ${showingResult ? "pb-4" : "pb-28"}`}>
        <div className="container mx-auto flex flex-col items-center gap-2 px-4 text-center text-xs text-muted-foreground lg:flex-row lg:justify-between lg:text-left min-[1800px]:max-w-[1680px] min-[2300px]:max-w-[2080px] min-[3000px]:max-w-[2700px]">
          <p>
            {tx("Desenvolvimento: Equipe de Desenvolvimento da Learn Buddy")} · {tx("CEO: Marcelo Macedo")}
          </p>
          <nav aria-label={tx("Sobre nós")} className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1">
            <Link to="/privacy" className="hover:text-foreground hover:underline">
              {t('footer.privacy', 'Política de Privacidade')}
            </Link>
            <Link to="/terms" className="hover:text-foreground hover:underline">
              {t('footer.terms', 'Termos de Uso')}
            </Link>
            <Link to="/about" className="hover:text-foreground hover:underline">
              {tx("Sobre nós")}
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
};

export default Index;