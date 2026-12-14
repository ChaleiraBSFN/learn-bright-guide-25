// Benefícios dos Buddys no jogo de estudo (só XP, dicas, combo, escudos e chance de Brilhante).
// Nunca dão créditos, planos ou permissões. Sem imports com "@/" para poder testar com node.

export type PerkRarity = "comum" | "raro" | "epico" | "lendario" | "supremo";

/** Benefícios de estudo do companheiro. */
export interface Perks {
  /** % a mais de XP nas respostas da rotina */
  xpPct: number;
  /** dicas sem custo de XP por sessão */
  freeHints: number;
  /** % a mais de XP ao resgatar missões */
  missionPct: number;
  /** escudos de sequência extras por semana */
  extraShields: number;
  /** multiplica a chance de chocar Brilhante */
  shinyMult: number;
  /** até quantos acertos seguidos o combo conta no XP */
  comboCap: number;
  /** erros por sessão que não zeram o combo */
  comboSaves: number;
  /** XP extra ao terminar uma sessão com respostas */
  finishXp: number;
}

/** Sem Buddy, o combo conta até 5 acertos seguidos. */
export const BASE_COMBO_CAP = 5;

export const NO_PERKS: Perks = { xpPct: 0, freeHints: 0, missionPct: 0, extraShields: 0, shinyMult: 1, comboCap: BASE_COMBO_CAP, comboSaves: 0, finishXp: 0 };

/** Quanto mais raro, muito mais benefícios e maiores. */
export const RARITY_PERKS: Record<PerkRarity, Perks> = {
  comum: { xpPct: 8, freeHints: 1, missionPct: 5, extraShields: 0, shinyMult: 1, comboCap: 6, comboSaves: 0, finishXp: 0 },
  raro: { xpPct: 15, freeHints: 2, missionPct: 10, extraShields: 0, shinyMult: 1.2, comboCap: 7, comboSaves: 1, finishXp: 5 },
  epico: { xpPct: 25, freeHints: 3, missionPct: 20, extraShields: 1, shinyMult: 1.5, comboCap: 8, comboSaves: 1, finishXp: 10 },
  lendario: { xpPct: 40, freeHints: 5, missionPct: 35, extraShields: 2, shinyMult: 2, comboCap: 10, comboSaves: 2, finishXp: 20 },
  supremo: { xpPct: 60, freeHints: 8, missionPct: 50, extraShields: 3, shinyMult: 3, comboCap: 12, comboSaves: 3, finishXp: 40 },
};

/** Linhas para mostrar os benefícios (em português; traduza com tx ao exibir). */
export function perkLines(p: Perks): Array<{ key: keyof Perks; text: string; value: number }> {
  const out: Array<{ key: keyof Perks; text: string; value: number }> = [];
  if (p.xpPct) out.push({ key: "xpPct", text: "+{n}% de XP nas respostas", value: p.xpPct });
  if (p.freeHints) out.push({ key: "freeHints", text: p.freeHints === 1 ? "{n} dica grátis por sessão" : "{n} dicas grátis por sessão", value: p.freeHints });
  if (p.comboCap > BASE_COMBO_CAP) out.push({ key: "comboCap", text: "Combo vale até x{n}", value: p.comboCap });
  if (p.comboSaves) out.push({ key: "comboSaves", text: p.comboSaves === 1 ? "{n} erro por sessão sem perder o combo" : "{n} erros por sessão sem perder o combo", value: p.comboSaves });
  if (p.finishXp) out.push({ key: "finishXp", text: "+{n} XP ao terminar a sessão", value: p.finishXp });
  if (p.missionPct) out.push({ key: "missionPct", text: "+{n}% de XP nas missões", value: p.missionPct });
  if (p.extraShields) out.push({ key: "extraShields", text: p.extraShields === 1 ? "+{n} escudo de sequência por semana" : "+{n} escudos de sequência por semana", value: p.extraShields });
  if (p.shinyMult > 1) out.push({ key: "shinyMult", text: "{n}x mais chance de Brilhante", value: p.shinyMult });
  return out;
}

/** XP de uma resposta corrigida na rotina, com combo, dica paga e o bônus do Buddy. */
export function scoreAnswer(o: { nota: number; correta: boolean; combo: number; savesUsed: number; hintPaid: boolean; perks: Perks }) {
  const saved = !o.correta && o.combo > 0 && o.savesUsed < o.perks.comboSaves;
  const combo = o.correta ? o.combo + 1 : saved ? o.combo : 0;
  const base = Math.max(1, o.nota * 2 + (o.correta ? Math.min(combo, o.perks.comboCap) * 2 : 0) - (o.hintPaid ? 2 : 0));
  const extra = Math.round((base * o.perks.xpPct) / 100);
  return { base, extra, gained: base + extra, combo, saved };
}

/** Bônus do Buddy por terminar a sessão (só se respondeu alguma pergunta). */
export function finishBonus(p: Perks, answered: number) {
  return answered > 0 ? p.finishXp : 0;
}
