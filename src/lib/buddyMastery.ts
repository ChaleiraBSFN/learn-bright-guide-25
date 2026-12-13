import type { Rarity, Species } from "@/lib/buddys";

/**
 * Trilha de maestria: cada Buddy tem a sua. Os pontos vêm do servidor
 * (minutos estudados com ele como companheiro + 2 por acerto).
 * Os prêmios são só visuais ou do jogo de estudo local — nunca créditos, plano ou permissões.
 */
export const MASTERY_TOTAL: Record<Rarity, number> = {
  comum: 600,
  raro: 900,
  epico: 1400,
  lendario: 2000,
  supremo: 2400,
};

export type MasteryMetal = "bronze" | "prata" | "ouro" | "mestre";
export type MasteryRewardKind = "titulo" | "emblema" | "moldura" | "xp" | "aura";

export interface MasteryLevel {
  /** 1..10 */
  level: number;
  name: string;
  metal: MasteryMetal;
  /** fração do total de pontos */
  pct: number;
  reward: { kind: MasteryRewardKind; text: string };
}

/** Textos em português; traduza com tx() ao exibir ({nome} = nome do Buddy). */
export const MASTERY_LEVELS: MasteryLevel[] = [
  { level: 1, name: "Bronze I", metal: "bronze", pct: 0.03, reward: { kind: "titulo", text: "Título “Amigo de {nome}”" } },
  { level: 2, name: "Bronze II", metal: "bronze", pct: 0.07, reward: { kind: "emblema", text: "Emblema de bronze no card" } },
  { level: 3, name: "Bronze III", metal: "bronze", pct: 0.12, reward: { kind: "moldura", text: "Moldura de bronze" } },
  { level: 4, name: "Prata I", metal: "prata", pct: 0.2, reward: { kind: "xp", text: "+1% de XP com este Buddy" } },
  { level: 5, name: "Prata II", metal: "prata", pct: 0.29, reward: { kind: "titulo", text: "Título “Parceiro de {nome}”" } },
  { level: 6, name: "Prata III", metal: "prata", pct: 0.39, reward: { kind: "moldura", text: "Moldura de prata" } },
  { level: 7, name: "Ouro I", metal: "ouro", pct: 0.5, reward: { kind: "xp", text: "+3% de XP com este Buddy (no total)" } },
  { level: 8, name: "Ouro II", metal: "ouro", pct: 0.62, reward: { kind: "titulo", text: "Título “Treinador de {nome}”" } },
  { level: 9, name: "Ouro III", metal: "ouro", pct: 0.8, reward: { kind: "moldura", text: "Moldura de ouro" } },
  { level: 10, name: "Mestre", metal: "mestre", pct: 1, reward: { kind: "aura", text: "Aura de Mestre, título “Mestre de {nome}” e selo Maestria completa" } },
];

export const METAL_COLOR: Record<MasteryMetal, string> = {
  bronze: "#D08A4E",
  prata: "#CBD5E1",
  ouro: "#FBBF24",
  mestre: "#E879F9",
};

export interface MasteryInfo {
  points: number;
  total: number;
  /** 0 = ainda sem nível, 10 = Mestre */
  level: number;
  current: MasteryLevel | null;
  next: MasteryLevel | null;
  /** pontos do nível atual e do próximo */
  from: number;
  to: number;
  /** 0..1 dentro do nível atual */
  progress: number;
  done: boolean;
}

export const levelPoints = (rarity: Rarity, lv: MasteryLevel) => Math.round(MASTERY_TOTAL[rarity] * lv.pct);

export function masteryOf(sp: Pick<Species, "rarity">, points = 0): MasteryInfo {
  const total = MASTERY_TOTAL[sp.rarity];
  const pts = Math.max(0, Math.floor(points) || 0);
  let level = 0;
  for (const lv of MASTERY_LEVELS) if (pts >= levelPoints(sp.rarity, lv)) level = lv.level;
  const current = level ? MASTERY_LEVELS[level - 1] : null;
  const next = MASTERY_LEVELS[level] ?? null;
  const from = current ? levelPoints(sp.rarity, current) : 0;
  const to = next ? levelPoints(sp.rarity, next) : total;
  const progress = next ? Math.min(1, (pts - from) / Math.max(1, to - from)) : 1;
  return { points: Math.min(pts, total), total, level, current, next, from, to, progress, done: level >= 10 };
}

/** XP extra da maestria: +1% a partir de Prata I, +3% a partir de Ouro I. */
export function masteryXpBonus(level: number): number {
  return level >= 7 ? 3 : level >= 4 ? 1 : 0;
}

/** Título mais alto conquistado (em português, com {nome}). */
export function masteryTitle(level: number): string | null {
  if (level >= 10) return "Mestre de {nome}";
  if (level >= 8) return "Treinador de {nome}";
  if (level >= 5) return "Parceiro de {nome}";
  if (level >= 1) return "Amigo de {nome}";
  return null;
}

/** Moldura visível no desenho do Buddy, se houver. */
export function masteryFrame(level: number): MasteryMetal | null {
  if (level >= 10) return "mestre";
  if (level >= 9) return "ouro";
  if (level >= 6) return "prata";
  if (level >= 3) return "bronze";
  return null;
}
