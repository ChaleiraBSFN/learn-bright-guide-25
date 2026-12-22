// Escolas do Brasil (Censo Escolar 2024, Inep), um arquivo por estado em /escolas.
// Cada nome começa com o código da rede: 1 federal, 2 estadual, 3 municipal, 4 particular.
export interface School { uf: string; city: string; name: string; network: string }

export const STATES: [string, string][] = [
  ["AC", "Acre"], ["AL", "Alagoas"], ["AP", "Amapá"], ["AM", "Amazonas"], ["BA", "Bahia"], ["CE", "Ceará"], ["DF", "Distrito Federal"],
  ["ES", "Espírito Santo"], ["GO", "Goiás"], ["MA", "Maranhão"], ["MT", "Mato Grosso"], ["MS", "Mato Grosso do Sul"], ["MG", "Minas Gerais"],
  ["PA", "Pará"], ["PB", "Paraíba"], ["PR", "Paraná"], ["PE", "Pernambuco"], ["PI", "Piauí"], ["RJ", "Rio de Janeiro"], ["RN", "Rio Grande do Norte"],
  ["RS", "Rio Grande do Sul"], ["RO", "Rondônia"], ["RR", "Roraima"], ["SC", "Santa Catarina"], ["SP", "São Paulo"], ["SE", "Sergipe"], ["TO", "Tocantins"],
];
const UFS = new Set(STATES.map(([uf]) => uf));
export const NETWORKS: Record<string, string> = { "1": "Federal", "2": "Estadual", "3": "Municipal", "4": "Particular" };

export type SchoolIndex = Record<string, string[]>;

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Busca sem acento e em qualquer ordem de palavras; quem começa com o texto vem primeiro. */
export function searchNames(list: string[], query: string, limit = 30, skip = 0): string[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return list.slice(0, limit);
  const hits = list.filter((item) => { const p = plain(item.slice(skip)); return words.every((w) => p.includes(w)); });
  const first = (item: string) => (plain(item.slice(skip)).startsWith(words[0]) ? 0 : 1);
  return hits.sort((a, b) => first(a) - first(b)).slice(0, limit);
}

/** Aceita só o formato conhecido; qualquer outra coisa vira null. */
export function parseSchool(raw: unknown): School | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { uf, city, name, network } = raw as Record<string, unknown>;
  if (typeof uf !== "string" || !UFS.has(uf) || typeof city !== "string" || typeof name !== "string") return null;
  const cleanName = name.trim().slice(0, 90), cleanCity = city.trim().slice(0, 60);
  if (cleanName.length < 2 || !cleanCity) return null;
  return { uf, city: cleanCity, name: cleanName, network: typeof network === "string" && network in NETWORKS ? network : "" };
}

const cache = new Map<string, Promise<SchoolIndex>>();
export function loadSchools(uf: string): Promise<SchoolIndex> {
  if (!UFS.has(uf)) return Promise.reject(new Error("uf"));
  let job = cache.get(uf);
  if (!job) {
    job = fetch(`/escolas/${uf}.json`).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.json() as Promise<SchoolIndex>; });
    job.catch(() => cache.delete(uf));
    cache.set(uf, job);
  }
  return job;
}
