import { useEffect, useRef, type FormEvent } from "react";
import { ArrowUp, BookOpen, CalendarDays, MessageCircle, PenTool, PlayCircle, Plus } from "lucide-react";
import { tx } from "@/i18n/tx";
import type { MobileMode } from "@/components/mobile/MobileDrawer";

export interface ComposerModeOption {
  mode: MobileMode;
  label: string;
}

const MODE_ICONS: Record<MobileMode, typeof BookOpen> = {
  study: BookOpen,
  video: PlayCircle,
  exercises: PenTool,
  plan: CalendarDays,
  chat: MessageCircle,
};

interface MobileComposerProps {
  value: string;
  onChange: (value: string) => void;
  mode: MobileMode;
  modes: ComposerModeOption[];
  onModeChange: (mode: MobileMode) => void;
  onSubmit: (text: string) => void;
  /** "+": abre o formulário completo do modo atual (nível, foto, matéria…). */
  onOpenOptions: () => void;
  placeholder: string;
  suggestions?: string[];
  busy?: boolean;
}

/** Campo de envio fixo no pé da tela do celular, com os modos logo acima. */
export const MobileComposer = ({
  value, onChange, mode, modes, onModeChange, onSubmit, onOpenOptions, placeholder, suggestions = [], busy = false,
}: MobileComposerProps) => {
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Começa com 2 linhas e cresce com o texto até 40% da altura da tela.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    const cap = Math.max(160, Math.round(window.innerHeight * 0.4));
    el.style.height = `${Math.min(el.scrollHeight, cap)}px`;
  }, [value]);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    const text = value.trim();
    if (!text || busy) return;
    onSubmit(text);
  };

  const canSend = value.trim().length > 0 && !busy;

  return (
    <div className="mobile-composer fixed inset-x-0 bottom-0 z-30 bg-gradient-to-t from-background from-70% to-background/0 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-5 md:hidden">
      {suggestions.length > 0 && !value && (
        <div className="-mx-3 mb-2 flex gap-2 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {suggestions.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => onSubmit(s)}
              disabled={busy}
              className="shrink-0 rounded-2xl bg-muted/70 px-3.5 py-2 text-left text-[13px] font-medium text-foreground/90 transition-colors active:bg-muted"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      {modes.length > 1 && (
        <div role="radiogroup" aria-label={tx("Modo")} className="mb-2 flex gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {modes.map(({ mode: m, label }) => {
            const Icon = MODE_ICONS[m];
            const active = m === mode;
            // Só o modo ativo mostra o ícone, para os quatro caberem numa linha em 360px.
            return (
              <button
                key={m}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => { onModeChange(m); inputRef.current?.focus({ preventScroll: true }); }}
                className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1.5 text-[13px] font-medium transition-colors ${
                  active ? "bg-foreground text-background" : "text-muted-foreground active:bg-foreground/10"
                }`}
              >
                {active && <Icon className="h-3.5 w-3.5" />}{label}
              </button>
            );
          })}
        </div>
      )}

      <form onSubmit={submit} className="flex items-end gap-1 rounded-[26px] bg-muted/80 p-1.5 ring-1 ring-foreground/10 focus-within:ring-foreground/25">
        <button
          type="button"
          onClick={onOpenOptions}
          aria-label={tx("Mais opções")}
          title={tx("Mais opções")}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-foreground/80 transition-colors active:bg-foreground/10"
        >
          <Plus className="h-5 w-5" />
        </button>
        <textarea
          ref={inputRef}
          rows={2}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) submit(e);
          }}
          enterKeyHint="send"
          placeholder={placeholder}
          aria-label={placeholder}
          className="max-h-[40dvh] min-h-[64px] flex-1 resize-none bg-transparent px-1 py-2 text-base leading-6 text-foreground outline-none placeholder:text-muted-foreground"
        />
        <button
          type="submit"
          disabled={!canSend}
          aria-label={tx("Enviar")}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-opacity disabled:opacity-30"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
      </form>
    </div>
  );
};
