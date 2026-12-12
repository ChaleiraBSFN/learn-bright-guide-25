/**
 * Buddys: cada sessão de estudo com cronômetro choca um ovo, e o tempo da sessão decide o ovo
 * (10, 15, 25, 45, 60 min e o Supremo, para 2 h ou mais). Quanto mais tempo, mais raro o Buddy.
 *
 * - A família do Buddy vem da matéria estudada (Cristal, Folha, Pergaminho, Tinta).
 * - Todo Buddy pode nascer na variante Brilhante (cores especiais e brilho).
 * - O Buddy companheiro ganha 1 XP por minuto estudado e evolui: Filhote → Jovem → Mestre.
 * - Assinantes Pro chocam também a família Constelação, têm mais chance de raros e de Brilhantes.
 *
 * A coleção fica salva neste aparelho, por conta. Ela é só cosmética: nunca decide plano,
 * créditos ou permissões (o plano vem do servidor via useSubscription).
 */

export type Family = "cristal" | "folha" | "pergaminho" | "tinta" | "constelacao";
export type Rarity = "comum" | "raro" | "epico" | "lendario" | "supremo";
export type Feature =
  | "glasses" | "orbit" | "antenna" | "crystal" | "apple" | "ring" | "halo"
  | "sprout" | "mushroom" | "drop" | "compass" | "lava" | "wings" | "flowers"
  | "scroll" | "owl" | "nemes" | "laurel" | "helmet" | "hourglass"
  | "quill" | "letter" | "bubble" | "beret" | "book"
  | "stars" | "comet" | "moon" | "sun" | "galaxy" | "crown" | "flame"
  | "cap" | "headphones" | "star" | "bow" | "scarf";

export interface Species {
  id: string;
  name: string;
  family: Family;
  rarity: Rarity;
  /** cores do corpo (topo → base), em hex */
  colors: [string, string];
  feature: Feature;
  desc: string;
  pro?: boolean;
}

/** Sessões com menos que isso não chocam ovo (mas o companheiro ganha XP do mesmo jeito). */
export const MIN_SESSION = 10;

export type TierKey = "pingo" | "broto" | "estrela" | "cometa" | "coroa" | "supremo";
export interface Tier {
  key: TierKey;
  min: number;
  label: string;
  desc: string;
  colors: [string, string];
  /** chance de cada raridade, em % */
  odds: Partial<Record<Rarity, number>>;
}

export const TIERS: Tier[] = [
  { key: "pingo", min: 10, label: "Ovo Pingo", desc: "Uma sessão rapidinha já choca um Buddy comum.", colors: ["#E0F2FE", "#38BDF8"], odds: { comum: 100 } },
  { key: "broto", min: 15, label: "Ovo Broto", desc: "Comuns e a primeira chance de um raro.", colors: ["#DCFCE7", "#22C55E"], odds: { comum: 65, raro: 35 } },
  { key: "estrela", min: 25, label: "Ovo Estrela", desc: "O clássico pomodoro: raros e chance de épico.", colors: ["#FEF9C3", "#EAB308"], odds: { comum: 25, raro: 55, epico: 20 } },
  { key: "cometa", min: 45, label: "Ovo Cometa", desc: "Épicos aparecem muito, e lendários também.", colors: ["#EDE9FE", "#8B5CF6"], odds: { raro: 35, epico: 50, lendario: 15 } },
  { key: "coroa", min: 60, label: "Ovo Coroa", desc: "Uma hora de foco: épico ou lendário garantido.", colors: ["#FEF3C7", "#F59E0B"], odds: { epico: 45, lendario: 55 } },
  { key: "supremo", min: 120, label: "Ovo Supremo", desc: "2 horas ou mais: um Buddy Supremo, o mais especial de todos.", colors: ["#FDF4FF", "#C026D3"], odds: { supremo: 100 } },
];

export const tierByKey = (k?: string | null) => TIERS.find((t) => t.key === k);
/** Ovo que uma sessão desse tamanho choca (null se for curta demais). */
export function tierFor(minutes: number): Tier | null {
  let t: Tier | null = null;
  for (const x of TIERS) if (minutes >= x.min) t = x;
  return t;
}
export function nextTier(minutes: number): Tier | null {
  return TIERS.find((x) => x.min > minutes) ?? null;
}

export const STAGES = [
  { key: "filhote", label: "Filhote", from: 0 },
  { key: "jovem", label: "Jovem", from: 90 },
  { key: "mestre", label: "Mestre", from: 300 },
] as const;
export type StageKey = (typeof STAGES)[number]["key"];

export const FAMILIES: Record<Family, { label: string; hint: string; color: string }> = {
  cristal: { label: "Cristal", hint: "Matemática, Física, Química, Programação", color: "#60A5FA" },
  folha: { label: "Folha", hint: "Biologia, Geografia, Ciências", color: "#34D399" },
  pergaminho: { label: "Pergaminho", hint: "História, Filosofia, Sociologia", color: "#FBBF24" },
  tinta: { label: "Tinta", hint: "Português, Inglês, Redação", color: "#F472B6" },
  constelacao: { label: "Constelação", hint: "Exclusiva do Pro · qualquer matéria", color: "#A78BFA" },
};

export const RARITY: Record<Rarity, { label: string; color: string; xpDup: number }> = {
  comum: { label: "Comum", color: "#94A3B8", xpDup: 20 },
  raro: { label: "Raro", color: "#38BDF8", xpDup: 35 },
  epico: { label: "Épico", color: "#A78BFA", xpDup: 60 },
  lendario: { label: "Lendário", color: "#FBBF24", xpDup: 100 },
  supremo: { label: "Supremo", color: "#E879F9", xpDup: 200 },
};

export const SPECIES: Species[] = [
  // Cristal — exatas
  { id: "calculino", name: "Calculino", family: "cristal", rarity: "comum", colors: ["#93C5FD", "#3B82F6"], feature: "glasses", desc: "Faz contas de cabeça e adora quando você mostra o passo a passo." },
  { id: "atomito", name: "Atomito", family: "cristal", rarity: "comum", colors: ["#67E8F9", "#0891B2"], feature: "orbit", desc: "Tem três elétrons de estimação que nunca param quietos." },
  { id: "bitbit", name: "Bitbit", family: "cristal", rarity: "comum", colors: ["#86EFAC", "#16A34A"], feature: "antenna", desc: "Pensa em zeros e uns e pisca quando encontra um bug." },
  { id: "prismo", name: "Prismo", family: "cristal", rarity: "raro", colors: ["#C4B5FD", "#7C3AED"], feature: "crystal", desc: "Separa a luz em cores, e problemas difíceis em partes fáceis." },
  { id: "newtito", name: "Newtito", family: "cristal", rarity: "raro", colors: ["#FCA5A5", "#DC2626"], feature: "apple", desc: "Uma maçã caiu na cabeça dele e ele nunca mais parou de pensar." },
  { id: "quasar", name: "Quasar", family: "cristal", rarity: "epico", colors: ["#A5B4FC", "#4338CA"], feature: "ring", desc: "Brilha mais que mil estrelas quando acerta uma questão de prova." },
  { id: "infinix", name: "Infinix", family: "cristal", rarity: "lendario", colors: ["#FDE68A", "#D97706"], feature: "halo", desc: "Conta até o infinito. Duas vezes." },
  // Folha — natureza
  { id: "brotinho", name: "Brotinho", family: "folha", rarity: "comum", colors: ["#BBF7D0", "#22C55E"], feature: "sprout", desc: "Cresce um pouquinho a cada minuto que você estuda." },
  { id: "fungui", name: "Fungui", family: "folha", rarity: "comum", colors: ["#FED7AA", "#EA580C"], feature: "mushroom", desc: "Decompõe matérias difíceis em pedacinhos." },
  { id: "goti", name: "Gotí", family: "folha", rarity: "comum", colors: ["#BAE6FD", "#0284C7"], feature: "drop", desc: "Já passou por todo o ciclo da água umas mil vezes." },
  { id: "bussolo", name: "Bússolo", family: "folha", rarity: "raro", colors: ["#FDE68A", "#CA8A04"], feature: "compass", desc: "Sempre sabe onde fica o norte — e o próximo tema." },
  { id: "vulcanito", name: "Vulcanito", family: "folha", rarity: "raro", colors: ["#FDBA74", "#B91C1C"], feature: "lava", desc: "Esquenta rápido, mas é só empolgação com placas tectônicas." },
  { id: "aurora", name: "Aurora", family: "folha", rarity: "epico", colors: ["#99F6E4", "#0D9488"], feature: "wings", desc: "Dança no céu do polo quando você bate a meta do dia." },
  { id: "gaia", name: "Gaia", family: "folha", rarity: "lendario", colors: ["#D9F99D", "#4D7C0F"], feature: "flowers", desc: "Guardiã de todos os ecossistemas. Floresce com a sua sequência." },
  // Pergaminho — humanas
  { id: "rolinho", name: "Rolinho", family: "pergaminho", rarity: "comum", colors: ["#FEF08A", "#CA8A04"], feature: "scroll", desc: "Guarda datas importantes enroladinhas na barriga." },
  { id: "corujito", name: "Corujito", family: "pergaminho", rarity: "comum", colors: ["#D6D3D1", "#78716C"], feature: "owl", desc: "Estuda de madrugada, mas recomenda dormir bem." },
  { id: "faraozinho", name: "Faraózinho", family: "pergaminho", rarity: "raro", colors: ["#FDE68A", "#B45309"], feature: "nemes", desc: "Sabe ler hieróglifos e linha do tempo de cabeça." },
  { id: "pensador", name: "Pensador", family: "pergaminho", rarity: "raro", colors: ["#E9D5FF", "#9333EA"], feature: "laurel", desc: "Pergunta \"por quê?\" até chegar na resposta." },
  { id: "cavaleiro", name: "Cavaleiro", family: "pergaminho", rarity: "epico", colors: ["#CBD5E1", "#475569"], feature: "helmet", desc: "Defende o seu foco contra qualquer distração." },
  { id: "cronos", name: "Cronos", family: "pergaminho", rarity: "lendario", colors: ["#FCD34D", "#92400E"], feature: "hourglass", desc: "Senhor do tempo. Cada minuto estudado vira areia dourada." },
  // Tinta — linguagens
  { id: "penito", name: "Penito", family: "tinta", rarity: "comum", colors: ["#FBCFE8", "#DB2777"], feature: "quill", desc: "Escreve redações nota mil — com a sua ajuda." },
  { id: "letrinha", name: "Letrinha", family: "tinta", rarity: "comum", colors: ["#FECDD3", "#E11D48"], feature: "letter", desc: "Coleciona palavras bonitas e sinônimos raros." },
  { id: "balaozinho", name: "Balãozinho", family: "tinta", rarity: "raro", colors: ["#A5F3FC", "#0E7490"], feature: "bubble", desc: "Fala \"hello\", \"hola\" e \"olá\" ao mesmo tempo." },
  { id: "poeta", name: "Poeta", family: "tinta", rarity: "epico", colors: ["#F5D0FE", "#A21CAF"], feature: "beret", desc: "Rima até a lista de exercícios." },
  { id: "lexicon", name: "Lexicon", family: "tinta", rarity: "lendario", colors: ["#FECACA", "#9F1239"], feature: "book", desc: "Um dicionário vivo, com asas de páginas." },
  // Constelação — exclusiva Pro
  { id: "nebulinha", name: "Nebulinha", family: "constelacao", rarity: "raro", colors: ["#C7D2FE", "#6366F1"], feature: "stars", desc: "Feita de poeira de estrelas e muita curiosidade.", pro: true },
  { id: "cometa", name: "Cometa", family: "constelacao", rarity: "raro", colors: ["#BAE6FD", "#2563EB"], feature: "comet", desc: "Passa voando pelas matérias e deixa um rastro de brilho.", pro: true },
  { id: "lunar", name: "Lunar", family: "constelacao", rarity: "epico", colors: ["#E2E8F0", "#64748B"], feature: "moon", desc: "Ilumina as noites de revisão antes da prova.", pro: true },
  { id: "solar", name: "Solar", family: "constelacao", rarity: "epico", colors: ["#FEF08A", "#F97316"], feature: "sun", desc: "Acorda cedo e já chega com energia para a rotina.", pro: true },
  { id: "galaxio", name: "Galáxio", family: "constelacao", rarity: "lendario", colors: ["#DDD6FE", "#5B21B6"], feature: "galaxy", desc: "Carrega uma galáxia inteira girando na barriga.", pro: true },
  { id: "dourado", name: "Buddy Dourado", family: "constelacao", rarity: "lendario", colors: ["#FEF3C7", "#D97706"], feature: "crown", desc: "O Buddy mais raro de todos. Diz a lenda que só nasce de quem não desiste.", pro: true },
  { id: "fenix", name: "Fênix", family: "constelacao", rarity: "lendario", colors: ["#FED7AA", "#DC2626"], feature: "flame", desc: "Renasce mais forte a cada nota baixa. Igual a você.", pro: true },
  // Variantes novas
  { id: "geometrix", name: "Geometrix", family: "cristal", rarity: "comum", colors: ["#FDE68A", "#F59E0B"], feature: "star", desc: "Enxerga triângulos, quadrados e ângulos em tudo." },
  { id: "robozinho", name: "Robozinho", family: "cristal", rarity: "raro", colors: ["#E2E8F0", "#64748B"], feature: "headphones", desc: "Estuda ouvindo lo-fi e nunca perde o foco." },
  { id: "petalinha", name: "Petalinha", family: "folha", rarity: "comum", colors: ["#FBCFE8", "#EC4899"], feature: "bow", desc: "Sabe o nome de todas as partes de uma flor." },
  { id: "abelhudo", name: "Abelhudo", family: "folha", rarity: "raro", colors: ["#FEF08A", "#CA8A04"], feature: "wings", desc: "Poliniza ideias de matéria em matéria." },
  { id: "formando", name: "Formando", family: "pergaminho", rarity: "comum", colors: ["#C7D2FE", "#4F46E5"], feature: "cap", desc: "Já está treinando para jogar o capelo para cima." },
  { id: "viajante", name: "Viajante", family: "pergaminho", rarity: "raro", colors: ["#FECACA", "#B91C1C"], feature: "scarf", desc: "Visitou todas as épocas da história de cachecol." },
  { id: "ecozinho", name: "Ecozinho", family: "tinta", rarity: "comum", colors: ["#A7F3D0", "#059669"], feature: "headphones", desc: "Repete tudo que ouve, em qualquer idioma." },
  { id: "rimador", name: "Rimador", family: "tinta", rarity: "raro", colors: ["#DDD6FE", "#7C3AED"], feature: "scarf", desc: "Transforma regra de gramática em verso." },
  // Supremos (sessões de 2 h ou mais)
  { id: "omega", name: "Ômega", family: "cristal", rarity: "supremo", colors: ["#BFDBFE", "#1D4ED8"], feature: "halo", desc: "Resolveu a última equação do universo. Só aparece para quem estuda 2 horas seguidas." },
  { id: "yggdra", name: "Yggdra", family: "folha", rarity: "supremo", colors: ["#BBF7D0", "#15803D"], feature: "flowers", desc: "A árvore da vida em forma de Buddy. Nasce de sessões de 2 horas ou mais." },
  { id: "imperador", name: "Imperador", family: "pergaminho", rarity: "supremo", colors: ["#FDE68A", "#B45309"], feature: "crown", desc: "Governou todos os impérios da história. Só se curva a quem estuda 2 horas." },
  { id: "musa", name: "Musa", family: "tinta", rarity: "supremo", colors: ["#FBCFE8", "#BE185D"], feature: "quill", desc: "Inspiração de todos os poetas. Escreve o seu nome nas estrelas depois de 2 horas de estudo." },
  { id: "cosmo", name: "Cosmo Supremo", family: "constelacao", rarity: "supremo", colors: ["#E9D5FF", "#6D28D9"], feature: "galaxy", desc: "Contém todas as estrelas do céu. O Buddy mais raro do Learn Buddy.", pro: true },
];

export const speciesById = (id?: string | null) => SPECIES.find((s) => s.id === id);

export function stageOf(xp: number): { key: StageKey; label: string; index: number; next: number | null; from: number } {
  let i = 0;
  for (let k = 0; k < STAGES.length; k++) if (xp >= STAGES[k].from) i = k;
  return { key: STAGES[i].key, label: STAGES[i].label, index: i, from: STAGES[i].from, next: STAGES[i + 1]?.from ?? null };
}

/** Família pela matéria escolhida ou, sem matéria, por palavras do tema. */
export function familyFor(subjectOrTopic = ""): Family | null {
  const s = subjectOrTopic.toLowerCase();
  if (/matem|f[ií]sic|qu[ií]mic|program|c[oó]dig|estat|[aá]lgebr|geometr|equa[cç]|fun[cç][aã]o|newton|[aá]tomo|tabela peri/.test(s)) return "cristal";
  if (/biolog|geograf|ci[eê]ncia|fotoss|c[eé]lula|ecolog|clima|relevo|planeta|sistema solar|ciclo da [aá]gua|gen[eé]tic/.test(s)) return "folha";
  if (/hist[oó]ri|filosof|sociolog|revolu|guerra|imp[eé]rio|brasil col|idade m[eé]dia|antig/.test(s)) return "pergaminho";
  if (/portugu|ingl[eê]s|reda[cç]|espanhol|literat|gram[aá]t|present perfect|linguag|figuras de/.test(s)) return "tinta";
  return null;
}

export interface OwnedBuddy { xp: number; count: number; hatchedAt: string; shiny?: number; useShiny?: boolean }
export interface BuddyState {
  owned: Record<string, OwnedBuddy>;
  active: string | null;
  hatched: number;
  totalMinutes: number;
  bestSession: number;
  byTier: Partial<Record<TierKey, number>>;
}

export const BUDDYS_EVENT = "lb_buddys_changed";
const keyFor = (uid?: string | null) => `lb_buddys_v1:${uid || "anon"}`;
const empty = (): BuddyState => ({ owned: {}, active: null, hatched: 0, totalMinutes: 0, bestSession: 0, byTier: {} });
const num = (v: unknown, min = 0) => Math.max(min, Number(v) || 0);

export function loadBuddys(uid?: string | null): BuddyState {
  try {
    const raw = JSON.parse(localStorage.getItem(keyFor(uid)) || "null") as Partial<BuddyState> | null;
    if (raw && typeof raw === "object" && raw.owned && typeof raw.owned === "object") {
      // só mantém espécies conhecidas e números válidos
      const owned: Record<string, OwnedBuddy> = {};
      for (const [id, b] of Object.entries(raw.owned)) {
        if (!speciesById(id) || !b) continue;
        owned[id] = { xp: num(b.xp), count: num(b.count, 1), hatchedAt: String(b.hatchedAt || ""), shiny: num(b.shiny), useShiny: !!b.useShiny && num(b.shiny) > 0 };
      }
      const byTier: Partial<Record<TierKey, number>> = {};
      for (const t of TIERS) if (raw.byTier?.[t.key]) byTier[t.key] = num(raw.byTier[t.key]);
      return {
        owned,
        active: raw.active && owned[raw.active] ? raw.active : null,
        hatched: num(raw.hatched),
        totalMinutes: num(raw.totalMinutes),
        bestSession: num(raw.bestSession),
        byTier,
      };
    }
  } catch { /* começa do zero */ }
  return empty();
}

function save(uid: string | null | undefined, s: BuddyState) {
  try { localStorage.setItem(keyFor(uid), JSON.stringify(s)); } catch { /* sem espaço */ }
  window.dispatchEvent(new Event(BUDDYS_EVENT));
}

export function setActiveBuddy(uid: string | null | undefined, id: string) {
  const s = loadBuddys(uid);
  if (!s.owned[id]) return;
  s.active = id;
  save(uid, s);
}

export function setShinyLook(uid: string | null | undefined, id: string, on: boolean) {
  const s = loadBuddys(uid);
  const b = s.owned[id];
  if (!b || !b.shiny) return;
  b.useShiny = on;
  save(uid, s);
}

const ORDER: Rarity[] = ["comum", "raro", "epico", "lendario", "supremo"];

function rollRarity(tier: Tier, pro: boolean): Rarity {
  let r = Math.random() * 100;
  let rarity: Rarity = "comum";
  for (const k of ORDER) {
    const p = tier.odds[k] ?? 0;
    if (r < p) { rarity = k; break; }
    r -= p;
  }
  // Pro: 25% de chance de subir uma raridade (nunca vira Supremo fora do Ovo Supremo)
  if (pro && rarity !== "supremo" && rarity !== "lendario" && Math.random() < 0.25) rarity = ORDER[ORDER.indexOf(rarity) + 1];
  return rarity;
}

function pickSpecies(family: Family | null, tier: Tier, pro: boolean): Species {
  let fam: Family = family ?? (["cristal", "folha", "pergaminho", "tinta"] as Family[])[Math.floor(Math.random() * 4)];
  // Pro: a partir do Ovo Estrela, 30% de chance de virar Constelação
  if (pro && tier.min >= 25 && Math.random() < 0.3) fam = "constelacao";
  const rarity = rollRarity(tier, pro);
  const candidates = SPECIES.filter((s) => s.family === fam && (!s.pro || pro));
  // raridade sorteada; se a família não tiver essa raridade, a mais próxima que ela tiver
  const want = ORDER.indexOf(rarity);
  const byDistance = [...ORDER].sort((a, b) => Math.abs(ORDER.indexOf(a) - want) - Math.abs(ORDER.indexOf(b) - want) || ORDER.indexOf(a) - ORDER.indexOf(b));
  for (const r of byDistance) {
    if (r === "supremo" && rarity !== "supremo") continue; // Supremo só no ovo dele
    const pool = candidates.filter((s) => s.rarity === r);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  }
  return SPECIES[0];
}

export interface StudyResult {
  counted: number;
  tier: Tier | null;
  hatched: { species: Species; isNew: boolean; shiny: boolean } | null;
  evolved: { species: Species; stage: string } | null;
}

/**
 * Entrega uma sessão ao ninho.
 * - xpMinutes: minutos novos (ainda não contados) — viram XP do companheiro.
 * - sessionMinutes: duração total da sessão — escolhe o ovo.
 * - alreadyTier: ovo que esta sessão já chocou (ao estender a sessão, só choca de novo se subir de ovo).
 */
export function finishSession(
  uid: string | null | undefined,
  opts: { xpMinutes: number; sessionMinutes: number; subjectOrTopic: string; pro: boolean; alreadyTier?: TierKey | null },
): StudyResult {
  const s = loadBuddys(uid);
  const counted = Math.max(0, Math.min(Math.floor(opts.xpMinutes), 240));
  const session = Math.max(0, Math.floor(opts.sessionMinutes));
  s.totalMinutes += counted;
  s.bestSession = Math.max(s.bestSession, session);

  let evolved: StudyResult["evolved"] = null;
  if (counted > 0 && s.active && s.owned[s.active]) {
    const before = stageOf(s.owned[s.active].xp).index;
    s.owned[s.active].xp += counted;
    const after = stageOf(s.owned[s.active].xp);
    if (after.index > before) evolved = { species: speciesById(s.active)!, stage: after.label };
  }

  const tier = tierFor(session);
  const prev = tierByKey(opts.alreadyTier);
  let hatched: StudyResult["hatched"] = null;
  if (tier && (!prev || tier.min > prev.min)) {
    const sp = pickSpecies(familyFor(opts.subjectOrTopic), tier, opts.pro);
    const shiny = Math.random() < (opts.pro ? 1 / 8 : 1 / 15);
    const had = s.owned[sp.id];
    if (had) { had.count += 1; had.xp += RARITY[sp.rarity].xpDup; if (shiny) { had.shiny = (had.shiny || 0) + 1; had.useShiny = true; } }
    else s.owned[sp.id] = { xp: 0, count: 1, hatchedAt: new Date().toISOString(), shiny: shiny ? 1 : 0, useShiny: shiny };
    if (!s.active) s.active = sp.id;
    s.hatched += 1;
    s.byTier[tier.key] = (s.byTier[tier.key] || 0) + 1;
    hatched = { species: sp, isNew: !had, shiny };
  }
  save(uid, s);
  return { counted, tier: hatched ? tier : null, hatched, evolved };
}
