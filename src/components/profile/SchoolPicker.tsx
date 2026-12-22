import { useEffect, useState } from "react";
import { Check, Loader2, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { tx } from "@/i18n/tx";
import { NETWORKS, STATES, loadSchools, searchNames, type School, type SchoolIndex } from "@/lib/schools";

const selectClass = "h-12 w-full rounded-xl border border-input bg-card px-3 text-base sm:text-sm";

/** Estado → cidade → escola, com a lista oficial do Censo Escolar. Quem não acha digita o nome. */
export function SchoolPicker({ value, onChange }: { value: School | null; onChange: (s: School | null) => void }) {
  const [uf, setUf] = useState(value?.uf ?? "");
  const [city, setCity] = useState(value?.city ?? "");
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SchoolIndex | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!uf || value) return;
    let alive = true;
    setIndex(null);
    setFailed(false);
    loadSchools(uf).then((data) => {
      if (!alive) return;
      setIndex(data);
      const cities = Object.keys(data);
      if (cities.length === 1) setCity(cities[0]);
    }).catch(() => { if (alive) setFailed(true); });
    return () => { alive = false; };
  }, [uf, value]);

  if (value) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-primary bg-primary/10 p-4">
        <Check className="h-5 w-5 shrink-0 text-primary" />
        <div className="min-w-0 flex-1">
          <p className="break-words font-semibold">{value.name}</p>
          <p className="text-sm text-muted-foreground">{[value.city, value.uf, value.network && tx(NETWORKS[value.network])].filter(Boolean).join(" · ")}</p>
        </div>
        <button type="button" onClick={() => { setQuery(""); onChange(null); }} aria-label={tx("Trocar de escola")} className="grid h-11 w-11 shrink-0 place-items-center rounded-full hover:bg-foreground/10"><X className="h-4 w-4" /></button>
      </div>
    );
  }

  const schools = index && city ? index[city] ?? [] : [];
  const results = searchNames(schools, query, 40, 1);
  const typed = query.trim();
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="school-uf">{tx("Estado")}</Label>
          <select id="school-uf" className={selectClass} value={uf} onChange={(e) => { setUf(e.target.value); setCity(""); setQuery(""); }}>
            <option value="">{tx("Escolha")}</option>
            {STATES.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="school-city">{tx("Cidade")}</Label>
          {failed ? (
            <Input id="school-city" className="h-12 rounded-xl" value={city} maxLength={60} onChange={(e) => setCity(e.target.value)} />
          ) : (
            <select id="school-city" className={selectClass} value={city} disabled={!index} onChange={(e) => { setCity(e.target.value); setQuery(""); }}>
              <option value="">{uf && !index ? tx("Carregando...") : tx("Escolha")}</option>
              {Object.keys(index ?? {}).map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          )}
        </div>
      </div>
      {uf && city && (
        <div className="space-y-2">
          <Label htmlFor="school-name">{tx("Escola")}</Label>
          <div className="relative">
            {uf && !index && !failed ? <Loader2 className="absolute left-3 top-3.5 h-5 w-5 animate-spin text-muted-foreground" /> : <Search className="absolute left-3 top-3.5 h-5 w-5 text-muted-foreground" />}
            <Input id="school-name" autoComplete="off" className="h-12 rounded-xl pl-10" value={query} maxLength={90} onChange={(e) => setQuery(e.target.value)} placeholder={tx("Busque pelo nome da escola")} />
          </div>
          <ul className="max-h-56 overflow-y-auto rounded-xl border border-border bg-card" aria-label={tx("Escolas encontradas")}>
            {results.map((item) => (
              <li key={item}>
                <button type="button" onClick={() => onChange({ uf, city, name: item.slice(1), network: item[0] })} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted">
                  <span className="min-w-0 break-words font-medium">{item.slice(1)}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{tx(NETWORKS[item[0]])}</span>
                </button>
              </li>
            ))}
            {typed.length >= 3 && (
              <li>
                <button type="button" onClick={() => onChange({ uf, city, name: typed, network: "" })} className="min-h-11 w-full px-3 py-2 text-left text-sm text-primary hover:bg-muted">
                  {tx("Não achei. Usar")} “{typed}”
                </button>
              </li>
            )}
            {!results.length && typed.length < 3 && <li className="p-3 text-sm text-muted-foreground">{tx("Digite o nome da sua escola.")}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
