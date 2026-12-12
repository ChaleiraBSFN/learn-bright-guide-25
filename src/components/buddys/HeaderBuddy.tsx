import { useNavigate } from "react-router-dom";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { useBuddys } from "@/hooks/useBuddys";
import { speciesById, stageOf } from "@/lib/buddys";
import { tx } from "@/i18n/tx";

/** Companheiro no cabeçalho: mostra o Buddy ativo e leva para a galeria. */
export const HeaderBuddy = () => {
  const navigate = useNavigate();
  const { state } = useBuddys();
  const sp = speciesById(state.active);
  const own = sp ? state.owned[sp.id] : undefined;
  if (!sp || !own) return null;
  return (
    <button
      type="button"
      onClick={() => navigate("/buddys")}
      aria-label={tx("Seu companheiro: {nome}").replace("{nome}", sp.name)}
      title={tx("Seu companheiro: {nome}").replace("{nome}", sp.name)}
      className="hidden items-center gap-1.5 rounded-full bg-foreground/5 py-0.5 pl-0.5 pr-3 text-sm font-bold ring-1 ring-foreground/10 transition hover:bg-foreground/10 md:inline-flex"
    >
      <BuddyArt species={sp} stage={stageOf(own.xp).key} shiny={!!own.useShiny} size={30} still />
      <span className="max-w-[7rem] truncate">{sp.name}</span>
    </button>
  );
};
