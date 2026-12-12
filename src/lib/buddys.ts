/**
 * Ninho de Buddys: o aluno choca ovos com minutos de estudo focado e coleciona criaturas
 * que evoluem enquanto estudam juntos.
 *
 * - Um ovo choca com EGG_GOAL minutos de sessões da rotina (sessões com menos de MIN_SESSION
 *   minutos não esquentam o ovo).
 * - A família do Buddy vem da matéria mais estudada enquanto o ovo esquentava.
 * - O Buddy companheiro ganha XP com cada minuto estudado e evolui: Filhote → Jovem → Mestre.
 * - Assinantes Pro chocam também a família Constelação e têm mais chance de raros.
 *
 * A coleção fica salva neste aparelho, por conta. Ela é só cosmética: nunca decide plano,
 * créditos ou permissões (o plano vem do servidor via useSubscription).
 */

export type Family = "cristal" | "folha" | "pergaminho" | "tinta" | "constelacao";
export type Rarity = "comum" | "raro" | "epico" | "lendario";
export type Feature =
  | "glasses" | "orbit" | "antenna" | "crystal" | "apple" | "ring" | "halo"
  | "sprout" | "mushroom" | "drop" | "compass" | "lava" | "wings" | "flowers"
  | "scroll" | "owl" | "nemes" | "laurel" | "helmet" | "hourglass"
  | "quill" | "letter" | "bubble" | "beret" | "book"
  | "stars" | "comet" | "moon" | "sun" | "galaxy" | "crown" | "flame";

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

export const EGG_GOAL = 25;
export const MIN_SESSION = 5;
export const STAGES = [
  { key: "filhote", label: "Filhote", from: 0 },
  { key: "jovem", label: "Jovem", from: 90 },
  { key: "mestre", label: "Mestre", from: 300 },
] as const;
export type StageKey = (typeof STAGES)[number]["key"];

export const FAMILIES: Record<Family, { label: string; hint: string; color: string; egg: [string, string] }> = {
  cristal: { label: "Cristal", hint: "Matemática, Física, Química, Programação", color: "#60A5FA", egg: ["#DBEAFE", "#60A5FA"] },
  folha: { label: "Folha", hint: "Biologia, Geografia, Ciências", color: "#34D399", egg: ["#D1FAE5", "#34D399"] },
  pergaminho: { label: "Pergaminho", hint: "História, Filosofia, Sociologia", color: "#FBBF24", egg: ["#FEF3C7", "#F59E0B"] },
  tinta: { label: "Tinta", hint: "Português, Inglês, Redação", color: "#F472B6", egg: ["#FCE7F3", "#EC4899"] },
  constelacao: { label: "Constelação", hint: "Exclusiva do Pro · qualquer matéria", color: "#A78BFA", egg: ["#312E81", "#A78BFA"] },
};

export const RARITY: Record<Rarity, { label: string; color: string; xpDup: number }> = {
  comum: { label: "Comum", color: "#94A3B8", xpDup: 20 },
  raro: { label: "Raro", color: "#38BDF8", xpDup: 35 },
  epico: { label: "Épico", color: "#A78BFA", xpDup: 60 },
  lendario: { label: "Lendário", color: "#FBBF24", xpDup: 100 },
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

export interface OwnedBuddy { xp: number; count: number; hatchedAt: string }
export interface BuddyState {
  egg: { minutes: number; byFamily: Partial<Record<Family, number>> };
  owned: Record<string, OwnedBuddy>;
  active: string | null;
  hatched: number;
  totalMinutes: number;
}

export const BUDDYS_EVENT = "lb_buddys_changed";
const keyFor = (uid?: string | null) => `lb_buddys_v1:${uid || "anon"}`;
const empty = (): BuddyState => ({ egg: { minutes: 0, byFamily: {} }, owned: {}, active: null, hatched: 0, totalMinutes: 0 });

export function loadBuddys(uid?: string | null): BuddyState {
  try {
    const raw = JSON.parse(localStorage.getItem(keyFor(uid)) || "null") as BuddyState | null;
    if (raw && typeof raw === "object" && raw.egg && raw.owned) {
      // só mantém espécies conhecidas e números válidos
      const owned: Record<string, OwnedBuddy> = {};
      for (const [id, b] of Object.entries(raw.owned)) {
        if (speciesById(id)) owned[id] = { xp: Math.max(0, Number(b.xp) || 0), count: Math.max(1, Number(b.count) || 1), hatchedAt: String(b.hatchedAt || "") };
      }
      return {
        egg: { minutes: Math.max(0, Number(raw.egg.minutes) || 0), byFamily: raw.egg.byFamily || {} },
        owned,
        active: raw.active && owned[raw.active] ? raw.active : null,
        hatched: Math.max(0, Number(raw.hatched) || 0),
        totalMinutes: Math.max(0, Number(raw.totalMinutes) || 0),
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

function rollRarity(pro: boolean): Rarity {
  const r = Math.random() * 100;
  const [c, ra, e] = pro ? [45, 78, 94] : [60, 88, 98];
  return r < c ? "comum" : r < ra ? "raro" : r < e ? "epico" : "lendario";
}

function pickSpecies(family: Family | null, pro: boolean): Species {
  let fam: Family = family ?? (["cristal", "folha", "pergaminho", "tinta"] as Family[])[Math.floor(Math.random() * 4)];
  // Pro: 30% de chance do ovo virar Constelação
  if (pro && Math.random() < 0.3) fam = "constelacao";
  const rarity = rollRarity(pro);
  const candidates = SPECIES.filter((s) => s.family === fam && (!s.pro || pro));
  // raridade sorteada; se a família não tiver essa raridade, a mais próxima que ela tiver
  const order: Rarity[] = ["comum", "raro", "epico", "lendario"];
  const want = order.indexOf(rarity);
  const byDistance = [...order].sort((a, b) => Math.abs(order.indexOf(a) - want) - Math.abs(order.indexOf(b) - want) || order.indexOf(a) - order.indexOf(b));
  for (const r of byDistance) {
    const pool = candidates.filter((s) => s.rarity === r);
    if (pool.length) return pool[Math.floor(Math.random() * pool.length)];
  }
  return SPECIES[0];
}

export interface StudyResult {
  counted: number;
  hatched: { species: Species; isNew: boolean } | null;
  evolved: { species: Species; stage: string } | null;
  eggMinutes: number;
}

/** Soma minutos de uma sessão: esquenta o ovo, dá XP ao companheiro e choca quando completa. */
export function addStudyMinutes(uid: string | null | undefined, minutes: number, subjectOrTopic: string, pro: boolean): StudyResult {
  const s = loadBuddys(uid);
  const m = Math.floor(minutes);
  if (m < MIN_SESSION) return { counted: 0, hatched: null, evolved: null, eggMinutes: s.egg.minutes };
  const counted = Math.min(m, 240);
  s.totalMinutes += counted;

  let evolved: StudyResult["evolved"] = null;
  if (s.active && s.owned[s.active]) {
    const before = stageOf(s.owned[s.active].xp).index;
    s.owned[s.active].xp += counted;
    const after = stageOf(s.owned[s.active].xp);
    if (after.index > before) evolved = { species: speciesById(s.active)!, stage: after.label };
  }

  const fam = familyFor(subjectOrTopic);
  if (fam) s.egg.byFamily[fam] = (s.egg.byFamily[fam] || 0) + counted;
  s.egg.minutes += counted;

  let hatched: StudyResult["hatched"] = null;
  if (s.egg.minutes >= EGG_GOAL) {
    const top = (Object.entries(s.egg.byFamily) as Array<[Family, number]>).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    const sp = pickSpecies(top, pro);
    const had = s.owned[sp.id];
    if (had) { had.count += 1; had.xp += RARITY[sp.rarity].xpDup; }
    else s.owned[sp.id] = { xp: 0, count: 1, hatchedAt: new Date().toISOString() };
    if (!s.active) s.active = sp.id;
    s.hatched += 1;
    // sobra de minutos já começa a esquentar o próximo ovo (no máximo meio ovo)
    s.egg = { minutes: Math.min(Math.floor(EGG_GOAL / 2), s.egg.minutes - EGG_GOAL), byFamily: {} };
    hatched = { species: sp, isNew: !had };
  }
  save(uid, s);
  return { counted, hatched, evolved, eggMinutes: s.egg.minutes };
}

/** Família do próximo ovo (a mais estudada até agora), para desenhar o ovo certo. */
export function eggFamily(s: BuddyState): Family | null {
  return (Object.entries(s.egg.byFamily) as Array<[Family, number]>).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}
