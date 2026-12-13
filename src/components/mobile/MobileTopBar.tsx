import type { ReactNode } from "react";
import { Menu, SquarePen } from "lucide-react";
import { tx } from "@/i18n/tx";

interface MobileTopBarProps {
  title: string;
  subtitle?: string;
  onMenu: () => void;
  onNew: () => void;
  newLabel: string;
  /** Algo discreto à direita, antes do botão de novo (ex.: entrar). */
  extra?: ReactNode;
}

/** Cabeçalho mínimo do celular: menu, título e "novo". Some a partir de 768px. */
export const MobileTopBar = ({ title, subtitle, onMenu, onNew, newLabel, extra }: MobileTopBarProps) => (
  <header className="mobile-topbar sticky top-0 z-40 bg-background/85 pt-[env(safe-area-inset-top)] backdrop-blur-md md:hidden">
    <div className="flex h-14 items-center gap-1 px-1.5">
      <button
        type="button"
        onClick={onMenu}
        aria-label={tx("Abrir menu")}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors active:bg-foreground/10"
      >
        <Menu className="h-[22px] w-[22px]" />
      </button>
      <div className="min-w-0 flex-1 px-1 text-center">
        <p className="truncate text-[15px] font-semibold leading-tight text-foreground">{title}</p>
        {subtitle && <p className="truncate text-[11px] leading-tight text-muted-foreground">{subtitle}</p>}
      </div>
      {extra}
      <button
        type="button"
        onClick={onNew}
        aria-label={newLabel}
        title={newLabel}
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-foreground transition-colors active:bg-foreground/10"
      >
        <SquarePen className="h-[21px] w-[21px]" />
      </button>
    </div>
  </header>
);
