import { masteryOf, masteryXpBonus } from "@/lib/buddyMastery";
import { brasiliaToday, rollEventSpecies, type EventKey } from "@/lib/buddyEvents";
/**
 * Buddys: cada sessão de estudo com cronômetro choca um ovo, e o tempo da sessão decide o ovo
 * (10, 15, 25, 45, 60 min e o Supremo, para 2 h ou mais). Quanto mais tempo, mais raro o Buddy.
 *
 * - A família do Buddy vem da matéria estudada (Cristal, Folha, Pergaminho, Tinta).
 * - Todo Buddy pode nascer na variante Brilhante (cores especiais e brilho).
 * - O Buddy companheiro ganha 1 XP por minuto estudado e evolui: Filhote → Jovem → Mestre.
 * - Assinantes Pro chocam também a família Constelação, têm mais chance de raros e de Brilhantes.
 * - Buddys de evento (família Evento): na época de cada evento, cada ovo tem uma chance extra de
 *   chocar o Buddy daquele evento (src/lib/buddyEvents.ts). Fora da época eles não saem no sorteio.
 *
 * - Cada Buddy pode vir no máximo 3 vezes (MAX_COPIES); depois disso o ovo choca outro.
 * - O companheiro dá benefícios de estudo (XP extra, dicas grátis, escudos…), maiores quanto
 *   mais raro ele for.
 *
 * Contas logadas: a coleção fica no servidor (src/lib/buddysServer.ts) e este arquivo guarda só uma
 * cópia no aparelho; visitantes sem conta usam a coleção local. Os benefícios valem só no jogo de estudo
 * local (XP, dicas, escudo de sequência, chance de Brilhante): nunca dão créditos, plano ou
 * permissões (o plano vem do servidor via useSubscription).
 */

export type Family = "cristal" | "folha" | "pergaminho" | "tinta" | "constelacao" | "evento";
export type Rarity = "comum" | "raro" | "epico" | "lendario" | "supremo";
export type Feature =
  | "glasses" | "orbit" | "antenna" | "crystal" | "apple" | "ring" | "halo"
  | "sprout" | "mushroom" | "drop" | "compass" | "lava" | "wings" | "flowers"
  | "scroll" | "owl" | "nemes" | "laurel" | "helmet" | "hourglass"
  | "quill" | "letter" | "bubble" | "beret" | "book"
  | "stars" | "comet" | "moon" | "sun" | "galaxy" | "crown" | "flame"
  | "cap" | "headphones" | "star" | "bow" | "scarf"
  // Buddys de evento
  | "santa" | "fireworks" | "carnival" | "bunny" | "junina" | "balloons" | "witch" | "cake";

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
  /** peso no sorteio dentro da raridade (padrão 1; menor = mais difícil de achar) */
  weight?: number;
  /** Buddy de evento: só sai chocando na época desse evento */
  event?: EventKey;
}

/** No máximo 3 cópias de cada Buddy; depois disso o ovo choca outro. */
export const MAX_COPIES = 3;
/** Peso a partir do qual o Buddy é marcado como "Raríssimo". */
export const VERY_RARE_WEIGHT = 0.4;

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
  { key: "estrela", min: 25, label: "Ovo Estrela", desc: "O clássico pomodoro: raros e chance de épico.", colors: ["#FEF9C3", "#EAB308"], odds: { comum: 30, raro: 55, epico: 15 } },
  { key: "cometa", min: 45, label: "Ovo Cometa", desc: "Épicos aparecem bastante, e às vezes um lendário.", colors: ["#EDE9FE", "#8B5CF6"], odds: { raro: 47, epico: 45, lendario: 8 } },
  { key: "coroa", min: 60, label: "Ovo Coroa", desc: "Uma hora de foco: épico garantido e boa chance de lendário.", colors: ["#FEF3C7", "#F59E0B"], odds: { epico: 70, lendario: 30 } },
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
  evento: { label: "Evento", hint: "Só na época de cada evento", color: "#F59E0B" },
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
  { id: "quasar", name: "Quasar", family: "cristal", rarity: "epico", colors: ["#A5B4FC", "#4338CA"], feature: "ring", desc: "Brilha mais que mil estrelas quando acerta uma questão de prova.", weight: 0.7 },
  { id: "infinix", name: "Infinix", family: "cristal", rarity: "lendario", colors: ["#FDE68A", "#D97706"], feature: "halo", desc: "Conta até o infinito. Duas vezes.", weight: 0.4 },
  // Folha — natureza
  { id: "brotinho", name: "Brotinho", family: "folha", rarity: "comum", colors: ["#BBF7D0", "#22C55E"], feature: "sprout", desc: "Cresce um pouquinho a cada minuto que você estuda." },
  { id: "fungui", name: "Fungui", family: "folha", rarity: "comum", colors: ["#FED7AA", "#EA580C"], feature: "mushroom", desc: "Decompõe matérias difíceis em pedacinhos." },
  { id: "goti", name: "Gotí", family: "folha", rarity: "comum", colors: ["#BAE6FD", "#0284C7"], feature: "drop", desc: "Já passou por todo o ciclo da água umas mil vezes." },
  { id: "bussolo", name: "Bússolo", family: "folha", rarity: "raro", colors: ["#FDE68A", "#CA8A04"], feature: "compass", desc: "Sempre sabe onde fica o norte — e o próximo tema." },
  { id: "vulcanito", name: "Vulcanito", family: "folha", rarity: "raro", colors: ["#FDBA74", "#B91C1C"], feature: "lava", desc: "Esquenta rápido, mas é só empolgação com placas tectônicas." },
  { id: "aurora", name: "Aurora", family: "folha", rarity: "epico", colors: ["#99F6E4", "#0D9488"], feature: "wings", desc: "Dança no céu do polo quando você bate a meta do dia." },
  { id: "gaia", name: "Gaia", family: "folha", rarity: "lendario", colors: ["#D9F99D", "#4D7C0F"], feature: "flowers", desc: "Guardiã de todos os ecossistemas. Floresce com a sua sequência.", weight: 0.5 },
  // Pergaminho — humanas
  { id: "rolinho", name: "Rolinho", family: "pergaminho", rarity: "comum", colors: ["#FEF08A", "#CA8A04"], feature: "scroll", desc: "Guarda datas importantes enroladinhas na barriga." },
  { id: "corujito", name: "Corujito", family: "pergaminho", rarity: "comum", colors: ["#D6D3D1", "#78716C"], feature: "owl", desc: "Estuda de madrugada, mas recomenda dormir bem." },
  { id: "faraozinho", name: "Faraózinho", family: "pergaminho", rarity: "raro", colors: ["#FDE68A", "#B45309"], feature: "nemes", desc: "Sabe ler hieróglifos e linha do tempo de cabeça." },
  { id: "pensador", name: "Pensador", family: "pergaminho", rarity: "raro", colors: ["#E9D5FF", "#9333EA"], feature: "laurel", desc: "Pergunta \"por quê?\" até chegar na resposta." },
  { id: "cavaleiro", name: "Cavaleiro", family: "pergaminho", rarity: "epico", colors: ["#CBD5E1", "#475569"], feature: "helmet", desc: "Defende o seu foco contra qualquer distração." },
  { id: "cronos", name: "Cronos", family: "pergaminho", rarity: "lendario", colors: ["#FCD34D", "#92400E"], feature: "hourglass", desc: "Senhor do tempo. Cada minuto estudado vira areia dourada.", weight: 0.5 },
  // Tinta — linguagens
  { id: "penito", name: "Penito", family: "tinta", rarity: "comum", colors: ["#FBCFE8", "#DB2777"], feature: "quill", desc: "Escreve redações nota mil — com a sua ajuda." },
  { id: "letrinha", name: "Letrinha", family: "tinta", rarity: "comum", colors: ["#FECDD3", "#E11D48"], feature: "letter", desc: "Coleciona palavras bonitas e sinônimos raros." },
  { id: "balaozinho", name: "Balãozinho", family: "tinta", rarity: "raro", colors: ["#A5F3FC", "#0E7490"], feature: "bubble", desc: "Fala \"hello\", \"hola\" e \"olá\" ao mesmo tempo." },
  { id: "poeta", name: "Poeta", family: "tinta", rarity: "epico", colors: ["#F5D0FE", "#A21CAF"], feature: "beret", desc: "Rima até a lista de exercícios." },
  { id: "lexicon", name: "Lexicon", family: "tinta", rarity: "lendario", colors: ["#FECACA", "#9F1239"], feature: "book", desc: "Um dicionário vivo, com asas de páginas.", weight: 0.5 },
  // Constelação — exclusiva Pro
  { id: "nebulinha", name: "Nebulinha", family: "constelacao", rarity: "raro", colors: ["#C7D2FE", "#6366F1"], feature: "stars", desc: "Feita de poeira de estrelas e muita curiosidade.", pro: true },
  { id: "cometa", name: "Cometa", family: "constelacao", rarity: "raro", colors: ["#BAE6FD", "#2563EB"], feature: "comet", desc: "Passa voando pelas matérias e deixa um rastro de brilho.", pro: true },
  { id: "lunar", name: "Lunar", family: "constelacao", rarity: "epico", colors: ["#E2E8F0", "#64748B"], feature: "moon", desc: "Ilumina as noites de revisão antes da prova.", pro: true },
  { id: "solar", name: "Solar", family: "constelacao", rarity: "epico", colors: ["#FEF08A", "#F97316"], feature: "sun", desc: "Acorda cedo e já chega com energia para a rotina.", pro: true },
  { id: "galaxio", name: "Galáxio", family: "constelacao", rarity: "lendario", colors: ["#DDD6FE", "#5B21B6"], feature: "galaxy", desc: "Carrega uma galáxia inteira girando na barriga.", pro: true, weight: 0.4 },
  { id: "dourado", name: "Buddy Dourado", family: "constelacao", rarity: "lendario", colors: ["#FEF3C7", "#D97706"], feature: "crown", desc: "O Buddy mais raro de todos. Diz a lenda que só nasce de quem não desiste.", pro: true, weight: 0.15 },
  { id: "fenix", name: "Fênix", family: "constelacao", rarity: "lendario", colors: ["#FED7AA", "#DC2626"], feature: "flame", desc: "Renasce mais forte a cada nota baixa. Igual a você.", pro: true, weight: 0.3 },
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
  { id: "omega", name: "Ômega", family: "cristal", rarity: "supremo", colors: ["#BFDBFE", "#1D4ED8"], feature: "halo", desc: "Resolveu a última equação do universo. Só aparece para quem estuda 2 horas seguidas.", weight: 0.8 },
  { id: "yggdra", name: "Yggdra", family: "folha", rarity: "supremo", colors: ["#BBF7D0", "#15803D"], feature: "flowers", desc: "A árvore da vida em forma de Buddy. Nasce de sessões de 2 horas ou mais." },
  { id: "imperador", name: "Imperador", family: "pergaminho", rarity: "supremo", colors: ["#FDE68A", "#B45309"], feature: "crown", desc: "Governou todos os impérios da história. Só se curva a quem estuda 2 horas." },
  { id: "musa", name: "Musa", family: "tinta", rarity: "supremo", colors: ["#FBCFE8", "#BE185D"], feature: "quill", desc: "Inspiração de todos os poetas. Escreve o seu nome nas estrelas depois de 2 horas de estudo.", weight: 0.8 },
  // Evento — só na época de cada data especial (Lendários)
  { id: "noelino", name: "Noelino", family: "evento", rarity: "lendario", colors: ["#FECACA", "#DC2626"], feature: "santa", event: "natal", desc: "Entrega presentes de conhecimento e deixa neve onde passa. Só aparece no Natal." },
  { id: "fogueto", name: "Fogueto", family: "evento", rarity: "lendario", colors: ["#FEF3C7", "#CA8A04"], feature: "fireworks", event: "ano-novo", desc: "Estoura fogos a cada meta cumprida. Só aparece no dia 1º de janeiro." },
  { id: "confetino", name: "Confetino", family: "evento", rarity: "lendario", colors: ["#F5D0FE", "#C026D3"], feature: "carnival", event: "carnaval", desc: "Samba entre um exercício e outro e joga confete nas respostas certas. Só no Carnaval." },
  { id: "bolinho", name: "Bolinho", family: "evento", rarity: "lendario", colors: ["#EDE9FE", "#7C3AED"], feature: "cake", event: "aniversario", desc: "Nasceu no aniversário do Learn Buddy e sopra uma velinha por dia de estudo." },
  { id: "pascoalino", name: "Pascoalino", family: "evento", rarity: "lendario", colors: ["#FCE7F3", "#DB2777"], feature: "bunny", event: "pascoa", desc: "Esconde ovos de chocolate atrás das matérias difíceis. Só na Páscoa." },
  { id: "caipirito", name: "Caipirito", family: "evento", rarity: "lendario", colors: ["#FED7AA", "#C2410C"], feature: "junina", event: "junina", desc: "Dança quadrilha com a tabuada e adora pé de moleque. Só aparece no dia 15 de junho." },
  { id: "pirulito", name: "Pirulito", family: "evento", rarity: "lendario", colors: ["#BAE6FD", "#0284C7"], feature: "balloons", event: "criancas", desc: "Transforma estudo em brincadeira e solta balões a cada acerto. Só no Dia das Crianças." },
  { id: "aboboro", name: "Abóboro", family: "evento", rarity: "lendario", colors: ["#FDBA74", "#C2410C"], feature: "witch", event: "halloween", desc: "Assusta as distrações e ilumina a noite de estudo com sua abóbora. Só no Halloween." },
  { id: "cosmo", name: "Cosmo Supremo", family: "constelacao", rarity: "supremo", colors: ["#E9D5FF", "#6D28D9"], feature: "galaxy", desc: "Contém todas as estrelas do céu. O Buddy mais raro do Learn Buddy.", pro: true, weight: 0.25 },
];

export const speciesById = (id?: string | null) => SPECIES.find((s) => s.id === id);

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
}

/** Quanto mais raro, mais benefícios e maiores. */
export const RARITY_PERKS: Record<Rarity, Perks> = {
  comum: { xpPct: 5, freeHints: 0, missionPct: 0, extraShields: 0, shinyMult: 1 },
  raro: { xpPct: 10, freeHints: 1, missionPct: 0, extraShields: 0, shinyMult: 1 },
  epico: { xpPct: 15, freeHints: 2, missionPct: 10, extraShields: 0, shinyMult: 1 },
  lendario: { xpPct: 25, freeHints: 3, missionPct: 20, extraShields: 1, shinyMult: 1.5 },
  supremo: { xpPct: 40, freeHints: 5, missionPct: 35, extraShields: 2, shinyMult: 2 },
};

const NO_PERKS: Perks = { xpPct: 0, freeHints: 0, missionPct: 0, extraShields: 0, shinyMult: 1 };

/**
 * Benefícios de um Buddy: base da raridade + fase (+ XP da trilha de maestria) (Jovem +3% XP, Mestre +6% XP e +1 dica),
 * +3% XP por cópia extra (até 3), +5% XP se estiver na versão Brilhante.
 */
export function perksOf(sp: Species | undefined, own: OwnedBuddy | undefined): Perks {
  if (!sp || !own) return { ...NO_PERKS };
  const p = { ...RARITY_PERKS[sp.rarity] };
  const st = stageOf(own.xp).index;
  p.xpPct += st === 1 ? 3 : st === 2 ? 6 : 0;
  if (st === 2) p.freeHints += 1;
  p.xpPct += (Math.min(MAX_COPIES, own.count) - 1) * 3;
  if (own.useShiny) p.xpPct += 5;
  p.xpPct += masteryXpBonus(masteryOf(sp, own.mastery ?? 0).level);
  return p;
}

/** Bônus de coleção: +1% de XP a cada 5 Buddys diferentes (até +9%). */
export function collectionBonus(s: BuddyState) {
  return Math.min(9, Math.floor(Object.keys(s.owned).length / 5));
}

/** Benefícios que valem agora: os do companheiro + bônus de coleção no XP. */
export function activePerks(s: BuddyState): Perks {
  const sp = speciesById(s.active);
  const p = perksOf(sp, sp ? s.owned[sp.id] : undefined);
  p.xpPct += collectionBonus(s);
  return p;
}

/** Linhas para mostrar os benefícios (em português; traduza com tx ao exibir). */
export function perkLines(p: Perks): Array<{ key: keyof Perks; text: string; value: number }> {
  const out: Array<{ key: keyof Perks; text: string; value: number }> = [];
  if (p.xpPct) out.push({ key: "xpPct", text: "+{n}% de XP nas respostas", value: p.xpPct });
  if (p.freeHints) out.push({ key: "freeHints", text: p.freeHints === 1 ? "{n} dica grátis por sessão" : "{n} dicas grátis por sessão", value: p.freeHints });
  if (p.missionPct) out.push({ key: "missionPct", text: "+{n}% de XP nas missões", value: p.missionPct });
  if (p.extraShields) out.push({ key: "extraShields", text: p.extraShields === 1 ? "+{n} escudo de sequência por semana" : "+{n} escudos de sequência por semana", value: p.extraShields });
  if (p.shinyMult > 1) out.push({ key: "shinyMult", text: "{n}x mais chance de Brilhante", value: p.shinyMult });
  return out;
}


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

export interface OwnedBuddy {
  xp: number;
  count: number;
  hatchedAt: string;
  shiny?: number;
  useShiny?: boolean;
  /** pontos da trilha de maestria (contados no servidor) */
  mastery?: number;
  /** cópias chocadas no servidor (as que contam no ranking) */
  ranked?: number;
  /** última vez que saiu do ovo (evita repetir o mesmo Buddy em seguida) */
  lastAt?: string;
}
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
        owned[id] = { xp: num(b.xp), count: Math.min(MAX_COPIES, num(b.count, 1)), hatchedAt: String(b.hatchedAt || ""), shiny: num(b.shiny), useShiny: !!b.useShiny && num(b.shiny) > 0, mastery: num(b.mastery), ranked: num(b.ranked), ...(b.lastAt ? { lastAt: String(b.lastAt) } : {}) };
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

/** Grava a coleção no aparelho (para contas logadas é a cópia do que está no servidor). */
export function saveBuddys(uid: string | null | undefined, s: BuddyState) { save(uid, s); }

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

function weightedPick(pool: Species[], owned: Record<string, OwnedBuddy> = {}, recent: string[] = []): Species {
  // Os 2 últimos chocados só voltam se não houver outro; quem você já tem pesa menos.
  const fresh = pool.filter((sp) => !recent.includes(sp.id));
  const list = fresh.length ? fresh : pool;
  const wt = (sp: Species) => (sp.weight ?? 1) / (1 + 2 * (owned[sp.id]?.count ?? 0));
  const total = list.reduce((a, sp) => a + wt(sp), 0);
  let r = Math.random() * total;
  for (const sp of list) { r -= wt(sp); if (r <= 0) return sp; }
  return list[list.length - 1];
}

const recentHatches = (owned: Record<string, OwnedBuddy>) =>
  Object.entries(owned)
    .sort((a, b) => (b[1].lastAt || b[1].hatchedAt || "").localeCompare(a[1].lastAt || a[1].hatchedAt || ""))
    .slice(0, 2)
    .map(([id]) => id);

/** Sorteia um Buddy respeitando família, raridade, peso e o limite de 3 cópias. null = tudo completo. */
function pickSpecies(owned: Record<string, OwnedBuddy>, family: Family | null, tier: Tier, pro: boolean): Species | null {
  const base: Family[] = ["cristal", "folha", "pergaminho", "tinta"];
  let fam: Family = family ?? base[Math.floor(Math.random() * 4)];
  // Pro: a partir do Ovo Estrela, 30% de chance de virar Constelação
  if (pro && tier.min >= 25 && Math.random() < 0.3) fam = "constelacao";
  const rarity = rollRarity(tier, pro);
  const want = ORDER.indexOf(rarity);
  const byDistance = [...ORDER].sort((a, b) => Math.abs(ORDER.indexOf(a) - want) - Math.abs(ORDER.indexOf(b) - want) || ORDER.indexOf(a) - ORDER.indexOf(b));
  const free = (sp: Species) => (!sp.pro || pro) && (owned[sp.id]?.count ?? 0) < MAX_COPIES;
  const recent = recentHatches(owned);
  // primeiro a família da matéria; se ela estiver completa nessa faixa, as outras famílias
  const families = [fam, ...base.filter((x) => x !== fam), ...(pro && fam !== "constelacao" ? (["constelacao"] as Family[]) : [])];
  // Ovo Supremo: todos os Supremos disputam juntos, pelo peso (o Cosmo é o mais difícil).
  if (rarity === "supremo") {
    const pool = SPECIES.filter((sp) => sp.rarity === "supremo" && free(sp));
    if (pool.length) return weightedPick(pool, owned, recent);
  }
  // Raríssimos (peso < 1) "escapam": com chance 1 - peso o ovo choca um Buddy da raridade de baixo,
  // mas nunca abaixo da menor raridade que o ovo promete.
  const floor = Math.min(...(Object.keys(tier.odds) as Rarity[]).map((r) => ORDER.indexOf(r)));
  let below = Infinity;
  let escaped: Species | null = null;
  let recentFallback: Species | null = null; // um dos 2 últimos: só se não houver outro
  for (const r of byDistance) {
    if (r === "supremo" && rarity !== "supremo") continue; // Supremo só no ovo dele
    if (ORDER.indexOf(r) >= below) continue;
    for (const [fi, fm] of families.entries()) {
      const pool = SPECIES.filter((sp) => sp.family === fm && sp.rarity === r && free(sp));
      if (!pool.length) continue;
      const sp = weightedPick(pool, owned, recent);
      // só sobrou um dos recentes nesta família: tenta a próxima antes de repetir
      if (recent.includes(sp.id) && fi < families.length - 1) { recentFallback = recentFallback ?? sp; continue; }
      // no Ovo Supremo o peso só decide qual Supremo vem (nunca cai de raridade)
      if (r === "supremo" || ORDER.indexOf(r) <= floor || Math.random() < (sp.weight ?? 1)) return sp;
      if (!escaped || recent.includes(escaped.id)) escaped = sp;
      below = ORDER.indexOf(r);
      break;
    }
  }
  // nada abaixo dele: fica com o raríssimo (de preferência um que não seja dos 2 últimos)
  if (escaped && !recent.includes(escaped.id)) return escaped;
  return recentFallback ?? escaped ?? null;
}

function hatchInto(s: BuddyState, sp: Species, tier: Tier | null, shinyChance: number): NonNullable<StudyResult["hatched"]> {
  const shiny = Math.random() < shinyChance;
  const had = s.owned[sp.id];
  const now = new Date().toISOString();
  if (had) { had.lastAt = now; had.count = Math.min(MAX_COPIES, had.count + 1); had.xp += RARITY[sp.rarity].xpDup; if (shiny) { had.shiny = (had.shiny || 0) + 1; had.useShiny = true; } }
  else s.owned[sp.id] = { xp: 0, count: 1, hatchedAt: now, lastAt: now, shiny: shiny ? 1 : 0, useShiny: shiny };
  if (!s.active) s.active = sp.id;
  s.hatched += 1;
  if (tier) s.byTier[tier.key] = (s.byTier[tier.key] || 0) + 1;
  return { species: sp, isNew: !had, shiny, copies: s.owned[sp.id].count };
}

const shinyBase = (pro: boolean) => (pro ? 1 / 8 : 1 / 15);

export interface StudyResult {
  counted: number;
  tier: Tier | null;
  hatched: { species: Species; isNew: boolean; shiny: boolean; copies: number } | null;
  /** coleção completa para esse ovo: os minutos viraram XP do companheiro */
  maxed?: boolean;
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
  let maxed = false;
  if (tier && (!prev || tier.min > prev.min)) {
    // Na época de um evento, o ovo pode virar o Buddy desse evento antes do sorteio normal.
    const counts = Object.fromEntries(Object.entries(s.owned).map(([id, o]) => [id, o.count]));
    const eventSp = speciesById(rollEventSpecies(counts, tier.key, brasiliaToday()));
    const sp = eventSp ?? pickSpecies(s.owned, familyFor(opts.subjectOrTopic), tier, opts.pro);
    if (sp) hatched = hatchInto(s, sp, tier, shinyBase(opts.pro) * activePerks(s).shinyMult);
    else if (s.active && s.owned[s.active]) { maxed = true; s.owned[s.active].xp += 50; }
  }
  save(uid, s);
  return { counted, tier: hatched ? tier : null, hatched, evolved, maxed };
}

/**
 * Painel admin: choca o ovo escolhido (ou um Buddy específico) na coleção deste aparelho.
 * Respeita o limite de 3 cópias. Quem pode abrir o painel é decidido no servidor (papel admin).
 */
export function adminHatch(uid: string | null | undefined, tierKey: TierKey, opts: { pro: boolean; speciesId?: string; shiny?: boolean; family?: Family | null }): StudyResult {
  const s = loadBuddys(uid);
  const tier = tierByKey(tierKey) ?? TIERS[0];
  let sp: Species | null = null;
  if (opts.speciesId) {
    const forced = speciesById(opts.speciesId);
    if (forced && (s.owned[forced.id]?.count ?? 0) < MAX_COPIES) sp = forced;
  } else sp = pickSpecies(s.owned, opts.family ?? null, tier, opts.pro);
  if (!sp) return { counted: 0, tier: null, hatched: null, evolved: null, maxed: true };
  const hatched = hatchInto(s, sp, tier, opts.shiny ? 1 : shinyBase(opts.pro) * activePerks(s).shinyMult);
  save(uid, s);
  return { counted: 0, tier, hatched, evolved: null };
}
