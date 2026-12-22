import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Loader2, Square, Volume2 } from "lucide-react";
import { tx } from "@/i18n/tx";
import { voiceSample } from "@/lib/lessonAudio";
import type { LessonVoice } from "@/lib/studyProfile";
import { cn } from "@/lib/utils";

const VOICES: { id: LessonVoice; label: string }[] = [{ id: "f", label: "Voz feminina" }, { id: "m", label: "Voz masculina" }];

/** Escolha da voz das videoaulas, com um botão para ouvir cada uma. `onListen` avisa quem estiver tocando outro som. */
export function VoicePicker({ value, onChange, onListen, className }: { value: LessonVoice | null; onChange: (v: LessonVoice) => void; onListen?: () => void; className?: string }) {
  const { i18n } = useTranslation();
  const [now, setNow] = useState<{ id: LessonVoice; state: "loading" | "playing" } | null>(null);
  const [failed, setFailed] = useState(false);
  const player = useRef<HTMLAudioElement | null>(null);
  const turn = useRef(0);
  const stop = () => { turn.current++; player.current?.pause(); setNow(null); };
  useEffect(() => () => { turn.current++; player.current?.pause(); }, []);

  const listen = async (id: LessonVoice) => {
    if (now?.id === id) { stop(); return; }
    stop();
    onListen?.();
    const mine = ++turn.current;
    // O iPhone só libera o som se o player nascer dentro do toque.
    const el = (player.current ??= new Audio());
    el.muted = true; void el.play().catch(() => {});
    setFailed(false); setNow({ id, state: "loading" });
    const url = await voiceSample(id, i18n.language || "pt");
    if (mine !== turn.current) return;
    if (!url) { setNow(null); setFailed(true); return; }
    el.muted = false; el.src = url;
    el.onended = () => { if (mine === turn.current) setNow(null); };
    el.play().then(() => { if (mine === turn.current) setNow({ id, state: "playing" }); }, () => { if (mine === turn.current) setNow(null); });
  };

  return (
    <div className={className}>
      <div role="radiogroup" aria-label={tx("Voz das videoaulas")} className="grid gap-2.5 sm:grid-cols-2">
        {VOICES.map((v) => {
          const on = value === v.id, mine = now?.id === v.id ? now.state : null;
          return (
            <div key={v.id} className={cn("flex items-center gap-2 rounded-2xl border bg-card p-2 pl-4 text-card-foreground transition-colors", on ? "border-primary bg-primary/10" : "border-border")}>
              <button type="button" role="radio" aria-checked={on} onClick={() => onChange(v.id)} className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-left font-semibold">
                <span className={cn("grid h-5 w-5 shrink-0 place-items-center rounded-full border", on ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40")}>{on && <Check className="h-3 w-3" strokeWidth={4} />}</span>
                {tx(v.label)}
              </button>
              <button type="button" onClick={() => void listen(v.id)} aria-label={`${tx(mine ? "Parar" : "Ouvir")}: ${tx(v.label)}`} className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border border-border px-3.5 text-sm font-semibold transition-colors hover:bg-muted">
                {mine === "loading" ? <Loader2 className="h-4 w-4 animate-spin" /> : mine ? <Square className="h-4 w-4" fill="currentColor" /> : <Volume2 className="h-4 w-4" />}{tx(mine ? "Parar" : "Ouvir")}
              </button>
            </div>
          );
        })}
      </div>
      {failed && <p role="status" className="mt-2 text-sm text-muted-foreground">{tx("Não deu para tocar a voz agora. Tente de novo em um minuto.")}</p>}
    </div>
  );
}
