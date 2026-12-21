import type { PlanPromoSettings } from "@/lib/currency";
/**
 * Configurações do site editáveis no painel admin.
 * Ficam em ai_config (section 'site_settings'): leitura pública, escrita só de admin (RLS).
 * Só guarde aqui textos e opções de apresentação — nada secreto.
 */
export interface SiteSettings {
  announcement: { enabled: boolean; text: string; linkLabel: string; linkUrl: string; tone: "info" | "promo" | "warning" };
  home: {
    heroTitle: string;
    heroHighlight: string;
    heroSubtitle: string;
    inputPlaceholder: string;
    suggestions: string[];
    challengeTopics: string[];
    defaultDailyMinutes: number;
    showTodayPanel: boolean;
    showStartGrid: boolean;
  };
  features: {
    studyGenEnabled: boolean;
    exercisesEnabled: boolean;
    trailEnabled: boolean;
    groupsEnabled: boolean;
    rankingEnabled: boolean;
    creditsEnabled: boolean;
    updateNoticesEnabled: boolean;
    routineEnabled: boolean;
    chatEnabled: boolean;
  };
  ads: { studyResult: boolean; exerciseResult: boolean; chat: boolean };
  rewardedAds: { enabled: boolean; adUnitPath: string; creditsPerAd: number; dailyLimit: number };
  chat: { title: string; subtitle: string; welcome: string; suggestions: string[] };
  pro: { headline: string; highlight: string; subheadline: string; ctaLabel: string };
  /** Promoção do plano Pro: o servidor aplica o mesmo desconto no pagamento do Stripe. */
  promo: PlanPromoSettings;
  /** Instalador do app para PC (Windows). */
  app: { windowsUrl: string; windowsVersion: string };
}

/** Textos padrão antigos da home: se ficaram salvos no painel, contam como não personalizados. */
export const LEGACY_HOME_DEFAULTS: Record<"heroTitle" | "heroHighlight" | "heroSubtitle" | "inputPlaceholder", string[]> = {
  heroTitle: ["Aprenda qualquer assunto de forma"],
  heroHighlight: ["clara e visual"],
  heroSubtitle: ["Digite um tema e receba na hora uma explicação na lousa, resumo, exercícios e mapa visual, tudo no seu nível. Estude com o cronômetro, mantenha sua sequência e choque Buddys pelo caminho — sozinho ou com a sua turma.", "Receba um material de estudo completo e personalizado, com resumos, exercícios, mapas visuais e plano de estudos adaptado ao seu ritmo — e ainda um modo de salas de aula para professores e alunos."],
  inputPlaceholder: ["O que você quer aprender hoje?"],
};

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  announcement: { enabled: false, text: "", linkLabel: "", linkUrl: "", tone: "info" },
  home: {
    heroTitle: "Qualquer matéria fica",
    heroHighlight: "fácil de entender",
    heroSubtitle:
      "Digite um tema e receba tudo pronto para estudar, no seu nível e no seu ritmo.",
    inputPlaceholder: "Qual assunto vamos dominar hoje?",
    suggestions: ["Fotossíntese", "Revolução Francesa", "Equação do 2º grau", "Tabela periódica", "Present Perfect"],
    challengeTopics: [],
    defaultDailyMinutes: 20,
    showTodayPanel: true,
    showStartGrid: true,
  },
  features: {
    studyGenEnabled: true,
    exercisesEnabled: true,
    trailEnabled: true,
    groupsEnabled: true,
    rankingEnabled: true,
    creditsEnabled: true,
    updateNoticesEnabled: true,
    routineEnabled: true,
    chatEnabled: true,
  },
  ads: { studyResult: true, exerciseResult: true, chat: true },
  rewardedAds: { enabled: false, adUnitPath: "", creditsPerAd: 5, dailyLimit: 5 },
  chat: {
    title: "Chat Buddy",
    subtitle: "Seu tutor IA — pergunte qualquer coisa ✨",
    welcome: "",
    suggestions: [],
  },
  pro: { headline: "Estude no modo", highlight: "lenda.", subheadline: "", ctaLabel: "" },
  promo: { enabled: false, percent: 20, duration: "once", endsAt: "", label: "" },
  app: {
    windowsUrl: "https://github.com/ChaleiraBSFN/learn-bright-guide-25/releases/latest/download/LearnBuddy-Setup.exe",
    windowsVersion: "",
  },
};

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Junta o que veio do banco com os padrões, ignorando campos de tipo errado. */
export function mergeSiteSettings(raw: unknown): SiteSettings {
  const merge = (base: any, over: any): any => {
    if (!isObj(over)) return base;
    const out: any = Array.isArray(base) ? [...base] : { ...base };
    for (const key of Object.keys(base)) {
      const b = base[key];
      const o = over[key];
      if (o === undefined || o === null) continue;
      if (Array.isArray(b)) out[key] = Array.isArray(o) ? o.filter((x) => typeof x === "string").slice(0, 30) : b;
      else if (isObj(b)) out[key] = merge(b, o);
      else if (typeof b === typeof o) out[key] = o;
    }
    return out;
  };
  return merge(DEFAULT_SITE_SETTINGS, raw);
}

/** Caminho de bloco do Ad Manager: /código-da-rede/nome-do-bloco */
export const isValidAdUnitPath = (p: string) => /^\/\d{3,20}(\/[\w.-]+)+$/.test(p.trim());

export const SITE_SETTINGS_EVENT = "lb_site_settings_changed";


/** Só aceita https para o link do instalador. */
export const isSafeDownloadUrl = (u: string) => {
  try { return new URL(u.trim()).protocol === "https:"; } catch { return false; }
};

export const isWindowsDesktop = () =>
  typeof navigator !== "undefined" && /Windows NT/i.test(navigator.userAgent) && !/Mobile|Android/i.test(navigator.userAgent);