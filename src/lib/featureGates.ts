/**
 * Liga cada recurso do site às duas chaves do painel admin:
 * - "Recursos" (configurações do site): desligado = some de todo o site;
 * - "Seções em desenvolvimento": desligada = continua visível, mas abre o aviso "em desenvolvimento".
 * Sem extensão nos imports: também roda direto no `node --test`.
 */
export interface SiteFeatures {
  studyGenEnabled: boolean;
  exercisesEnabled: boolean;
  trailEnabled: boolean;
  groupsEnabled: boolean;
  rankingEnabled: boolean;
  creditsEnabled: boolean;
  updateNoticesEnabled: boolean;
  routineEnabled: boolean;
  chatEnabled: boolean;
}

export const FEATURES = {
  chat: { setting: "chatEnabled", flag: "chat_buddy" },
  routine: { setting: "routineEnabled" },
  studyGen: { setting: "studyGenEnabled" },
  exercises: { setting: "exercisesEnabled", flag: "exercises" },
  plan: { flag: "study_plan" },
  history: { flag: "history" },
  trail: { setting: "trailEnabled", flag: "trail" },
  ranking: { setting: "rankingEnabled", flag: "ranking" },
  groups: { setting: "groupsEnabled", flag: "study_groups" },
  community: { flag: "community" },
  shop: { setting: "creditsEnabled", flag: "shop" },
  updateNotices: { setting: "updateNoticesEnabled" },
  carousel: { flag: "carousel" },
  promoBanners: { flag: "promo_banners" },
  engineStatus: { flag: "engine_status" },
  subscription: { flag: "subscription" },
  passwordRecovery: { flag: "password_recovery" },
  imageOcr: { flag: "image_ocr" },
  sources: { flag: "external_sources" },
  images: { flag: "images_section" },
  videos: { flag: "videos_section" },
} as const satisfies Record<string, { setting?: keyof SiteFeatures; flag?: string }>;

export type FeatureName = keyof typeof FEATURES;
export type FeatureState = "on" | "off" | "dev";

/** Seções que existem no site e por isso aparecem no painel "Seções em desenvolvimento". */
export const SECTION_KEYS: string[] = Object.values(FEATURES)
  .map((f) => ("flag" in f ? f.flag : undefined))
  .filter((k): k is NonNullable<typeof k> => Boolean(k));

/** "off" = escondido (Recursos); "dev" = aviso em desenvolvimento (seção desligada); senão "on". */
export function featureState(name: FeatureName, features: SiteFeatures, flags: Record<string, boolean | undefined>): FeatureState {
  const f: { setting?: keyof SiteFeatures; flag?: string } = FEATURES[name];
  if (f.setting && features[f.setting] === false) return "off";
  if (f.flag && flags[f.flag] === false) return "dev";
  return "on";
}
