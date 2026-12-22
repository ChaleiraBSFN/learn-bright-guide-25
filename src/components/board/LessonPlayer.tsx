import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useTranslation } from "react-i18next";
import { Captions, Maximize, Pause, Play, Loader2, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import type { StudyContent } from "@/types/study";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { useBuddys } from "@/hooks/useBuddys";
import { speciesById } from "@/lib/buddys";
import { startValues } from "@/lib/explorers";
import { buildScenes, sceneSeconds, spokenLines, type Scene } from "@/lib/lessonVideo";
import { loadLessonTrack, type LessonTrack } from "@/lib/lessonAudio";
import { naturalVoice, speak } from "@/lib/speech";
import { cn } from "@/lib/utils";
import { tx } from "@/i18n/tx";
import { CalcSteps } from "./CalcSteps";
import { ExplorerFigure } from "./ExplorerFigure";
import { MathText } from "./MathText";

type Sound = { kind: "loading" | "none" | "unavailable" } | { kind: "track"; track: LessonTrack } | { kind: "browser"; voice: SpeechSynthesisVoice };
const RATES = [1, 1.25, 1.5, 0.75];
const enter = "motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 motion-safe:duration-500";

/** O modelo se mexe sozinho durante a cena, para mostrar o que muda. */
function MovingModel({ scene, playing }: { scene: Extract<Scene, { kind: "explorer" }>; playing: boolean }) {
  const [values, setValues] = useState(scene.values);
  useEffect(() => {
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let k = 0;
    const id = window.setInterval(() => {
      k += 0.09;
      setValues(startValues(scene.model, Object.fromEntries(scene.model.params.map((p, i) => [p.key, scene.values[p.key] + Math.sin(k + i * 0.9) * (p.max - p.min) * 0.22]))));
    }, 90);
    return () => window.clearInterval(id);
  }, [playing, scene]);
  return (
    <div className="mx-auto w-full max-w-md text-center">
      <ExplorerFigure id={scene.model.id} values={values} label={tx(scene.model.title)} />
      <MathText value={tx(scene.model.results(values).slice(-1)[0])} className="mt-3 block text-xl text-board-chalk" />
    </div>
  );
}

function SceneView({ scene, playing }: { scene: Scene; playing: boolean }) {
  switch (scene.kind) {
    case "title": return (
      <div className={cn("text-center", enter)}><h3 className="text-balance font-display text-3xl font-bold text-board-chalk sm:text-5xl">{scene.title}</h3>{scene.text && <p className="mx-auto mt-5 max-w-xl text-pretty text-lg leading-8 text-board-chalk/75">{scene.text}</p>}</div>
    );
    case "scheme": return (
      <ol className="mx-auto grid w-full max-w-lg gap-3">
        {scene.nodes.map((n, i) => (
          <li key={i} className={cn("flex items-start gap-3 rounded-2xl border border-board-chalk/15 px-4 py-3 transition-opacity duration-500", i < scene.shown ? "opacity-100" : "opacity-15", i === scene.shown - 1 && "border-board-accent/70 bg-board-accent/10")}>
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-board-chalk text-sm font-bold text-board-surface">{i + 1}</span>
            <span className="min-w-0"><MathText value={n.rotulo} className="block text-lg font-semibold text-board-chalk" />{n.detalhe && <span className="block text-sm leading-6 text-board-chalk/70">{n.detalhe}</span>}</span>
          </li>
        ))}
      </ol>
    );
    case "calc": {
      // Mostra só os últimos passos para a conta atual caber grande na tela.
      const from = Math.max(0, scene.shown - (scene.solved ? 1 : 3));
      return (
        <div className="mx-auto w-full max-w-lg">
          <ol className="space-y-5">
            {scene.calc.steps.slice(from, scene.shown).map((s, i) => {
              const n = from + i, last = n === scene.shown - 1 && !scene.solved;
              return (
                <li key={n} className={cn("flex gap-3 transition-opacity", last ? enter : "opacity-55")}>
                  <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-board-chalk text-sm font-bold text-board-surface">{n + 1}</span>
                  <div className="min-w-0 flex-1">{s.note && <p className="text-board-chalk/75">{s.note}</p>}<div className="overflow-x-auto py-1"><MathText value={s.math} focus={last ? s.focus : undefined} className={cn("text-board-chalk", last ? "text-3xl sm:text-4xl" : "text-xl")} /></div></div>
                </li>
              );
            })}
          </ol>
          {scene.solved && <CalcSteps calc={{ ...scene.calc, question: undefined, steps: [] }} animate />}
        </div>
      );
    }
    case "explorer": return <MovingModel scene={scene} playing={playing} />;
    case "point": return (
      <div className={cn("mx-auto w-full max-w-xl", enter)}><h3 className="text-balance font-display text-2xl font-bold text-board-accent sm:text-3xl">{scene.title}</h3>
        <ul className="mt-5 space-y-3">{scene.lines.map((l, i) => <li key={i} className="text-pretty text-lg leading-8 text-board-chalk">{l}</li>)}</ul></div>
    );
    case "mistake": return (
      <div className={cn("mx-auto grid w-full max-w-xl gap-4", enter)}>
        <div className="rounded-2xl border border-rose-400/50 bg-rose-400/10 p-5"><p className="text-sm font-semibold text-rose-300">{tx("Erro comum")}</p><p className="mt-1 text-lg leading-7 text-board-chalk">{scene.wrong}</p></div>
        <div className="rounded-2xl border border-emerald-400/50 bg-emerald-400/10 p-5"><p className="text-sm font-semibold text-emerald-300">{tx("Faça assim")}</p><p className="mt-1 text-lg leading-7 text-board-chalk">{scene.right}</p></div>
      </div>
    );
    case "end": return (
      <div className={cn("text-center", enter)}><h3 className="font-display text-3xl font-bold text-board-chalk sm:text-4xl">{tx("Fim da aula")}</h3>{scene.text && <p className="mx-auto mt-5 max-w-xl text-pretty text-lg leading-8 text-board-chalk/80">{scene.text}</p>}</div>
    );
  }
}

/** Videoaula do Buddy: animação narrada, montada na hora com o material do aluno. */
export default function LessonPlayer({ content, tema, open, onOpenChange }: { content: Partial<StudyContent>; tema: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { i18n } = useTranslation();
  const lang = i18n.language || "pt";
  const scenes = useMemo(() => buildScenes(content, tema, {
    intro: tx("Hoje vamos aprender sobre"), watch: tx("Agora veja o desenho se mexer."), mistake: tx("Cuidado com este erro comum"), avoid: tx("Faça assim"),
    end: tx("Agora é a sua vez de praticar!"), result: tx("Resultado"), tr: tx,
  }), [content, tema]);
  const { state } = useBuddys();
  const host = speciesById(state.active ?? "") ?? speciesById("calculino");
  const [at, setAt] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [rate, setRate] = useState(1);
  const [ended, setEnded] = useState(false);
  // De onde vem a voz: faixa do servidor, voz boa do navegador, ou só a legenda.
  const [sound, setSound] = useState<Sound>({ kind: "loading" });
  const stage = useRef<HTMLDivElement>(null);
  const player = useRef<HTMLAudioElement>(null);
  const atRef = useRef(at);
  atRef.current = at;
  const scene = scenes[Math.min(at, scenes.length - 1)];
  const track = sound.kind === "track" ? sound.track : null;
  const waiting = sound.kind === "loading";
  const mute = sound.kind === "none" || sound.kind === "unavailable";

  const lines = useMemo(() => spokenLines(scenes, lang), [scenes, lang]);
  useEffect(() => {
    if (!open) return;
    let live = true;
    setSound({ kind: "loading" }); setAt(0); setPlaying(true); setEnded(false);
    void loadLessonTrack(lines).then(async (found) => {
      const voice = found ? null : await naturalVoice(lang);
      // Quem escolheu começar sem voz não é interrompido no meio.
      if (live) setSound((s) => (s.kind !== "loading" ? s : found ? { kind: "track", track: found } : voice ? { kind: "browser", voice } : { kind: "unavailable" }));
    });
    return () => { live = false; };
  }, [open, lines, lang]);

  const go = useCallback((n: number) => {
    const next = Math.max(0, Math.min(scenes.length - 1, n));
    setEnded(false); setAt(next);
    if (track && player.current) player.current.currentTime = track.starts[next];
  }, [scenes.length, track]);

  // Com a faixa, o áudio é o relógio: a cena muda quando a narração chega nela.
  useEffect(() => {
    const el = player.current;
    if (!el || !track || !open) return;
    el.playbackRate = rate; el.muted = muted;
    if (!playing || ended) { el.pause(); return; }
    let frame = 0, live = true;
    const tick = () => {
      let n = 0;
      while (n + 1 < track.starts.length && track.starts[n + 1] <= el.currentTime + 0.02) n++;
      if (n !== atRef.current) setAt(n);
      frame = requestAnimationFrame(tick);
    };
    // O iPhone só toca depois de um toque: nesse caso fica pausado, com o botão de continuar.
    el.play().then(() => { if (live) frame = requestAnimationFrame(tick); }, (e: DOMException) => { if (live && e.name === "NotAllowedError") setPlaying(false); });
    return () => { live = false; cancelAnimationFrame(frame); };
  }, [track, open, playing, ended, rate, muted]);

  useEffect(() => {
    if (!open || !playing || ended || waiting || track) return;
    let over = false, gap = 0;
    const next = () => { if (over) return; over = true; if (at + 1 < scenes.length) setAt(at + 1); else { setEnded(true); setPlaying(false); } };
    const seconds = sceneSeconds(scene) / rate, voice = sound.kind === "browser" && !muted ? sound.voice : null;
    // Com voz, a cena termina quando a fala acaba; o relógio só entra se o navegador não falar.
    const stop = voice ? speak(lines[at], voice, rate, () => { gap = window.setTimeout(next, 450); }) : undefined;
    const clock = window.setTimeout(next, (voice ? seconds * 2.2 + 4 : seconds) * 1000);
    return () => { over = true; window.clearTimeout(clock); window.clearTimeout(gap); stop?.(); };
  }, [open, playing, ended, waiting, track, sound, at, scene, scenes.length, lines, muted, rate]);

  const toggle = () => { if (ended) go(0); setPlaying((p) => ended || !p); };
  const full = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void stage.current?.requestFullscreen?.().catch(() => {}); };
  const button = "grid h-11 w-11 shrink-0 place-items-center rounded-full text-board-chalk transition-colors hover:bg-board-chalk/10 disabled:opacity-30";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content ref={stage} aria-describedby={undefined} className="lesson-player fixed inset-0 z-[70] flex flex-col bg-board-surface text-board-chalk outline-none"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") go(at + 1); else if (e.key === "ArrowLeft") go(at - 1);
            else if (e.key === " " && !(e.target as HTMLElement).closest("button")) { e.preventDefault(); toggle(); }
          }}>
          {track && <audio ref={player} src={track.url} preload="auto" onEnded={() => { setEnded(true); setPlaying(false); }} />}
          <div className="flex h-16 shrink-0 items-center gap-3 px-4">
            <DialogPrimitive.Title className="min-w-0 flex-1 truncate font-semibold">{tx("Videoaula")}: {tema}</DialogPrimitive.Title>
            <DialogPrimitive.Close className={button} aria-label={tx("Fechar")}><X className="h-5 w-5" /></DialogPrimitive.Close>
          </div>

          <div className="relative min-h-0 flex-1 overflow-y-auto">
            <div className="grid min-h-full place-items-center px-5 pb-6 pt-2 sm:px-12"><div className="w-full"><SceneView key={scene.kind === "calc" || scene.kind === "scheme" ? scene.kind : at} scene={scene} playing={playing && !waiting} /></div></div>
          </div>

          <div className="shrink-0 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="mx-auto flex min-h-[5.5rem] max-w-3xl items-center gap-3">
              {host && <div aria-hidden="true" className={cn("shrink-0", playing && !waiting && "motion-safe:animate-[lesson-talk_1.1s_ease-in-out_infinite]")}><BuddyArt species={host} stage="filhote" size={80} /></div>}
              {waiting ? (
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1" role="status">
                  <p className="flex items-center gap-2 text-sm text-board-chalk/85 sm:text-base"><Loader2 className="h-4 w-4 shrink-0 animate-spin" />{tx("Preparando a narração. Pode levar meio minuto.")}</p>
                  <button type="button" onClick={() => setSound({ kind: "none" })} className="min-h-11 text-sm font-semibold text-board-accent underline-offset-4 hover:underline">{tx("Assistir sem voz")}</button>
                </div>
              ) : (
                <div className="min-w-0 flex-1">
                  {sound.kind === "unavailable" && at === 0 && <p role="status" className="mb-1 text-sm text-board-accent">{tx("A voz está indisponível agora. Acompanhe pela legenda.")}</p>}
                  {(captions || sound.kind === "unavailable") && <p className="line-clamp-3 min-w-0 flex-1 text-sm leading-6 text-board-chalk/85 sm:text-base">{scene.say}</p>}
                </div>
              )}
            </div>
            <div className="mx-auto flex max-w-3xl gap-1 py-2" role="group" aria-label={tx("Cenas da aula")}>
              {scenes.map((_, i) => (
                <button key={i} type="button" onClick={() => go(i)} aria-label={`${tx("Cena")} ${i + 1}`} aria-current={i === at} className="flex h-6 min-w-0 flex-1 items-center"><span className={cn("h-1.5 w-full rounded-full", i <= at ? "bg-board-accent" : "bg-board-chalk/20")} /></button>
              ))}
            </div>
            <div className="mx-auto flex max-w-3xl items-center justify-between">
              <div className="flex">
                <button type="button" className={button} disabled={waiting || mute} onClick={() => setMuted((m) => !m)} aria-pressed={!muted} aria-label={tx(muted ? "Ligar a voz" : "Desligar a voz")}>{!muted && !mute ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}</button>
                <button type="button" className={cn(button, !captions && "opacity-50")} onClick={() => setCaptions((c) => !c)} aria-pressed={captions} aria-label={tx("Legenda")}><Captions className="h-5 w-5" /></button>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" className={button} disabled={at === 0} onClick={() => go(at - 1)} aria-label={tx("Cena anterior")}><SkipBack className="h-5 w-5" /></button>
                <button type="button" onClick={toggle} aria-label={tx(ended ? "Ver de novo" : playing ? "Pausar" : "Continuar")} className="grid h-14 w-14 place-items-center rounded-full bg-board-chalk text-board-surface transition-transform active:scale-[0.96]">{ended ? <RotateCcw className="h-6 w-6" /> : playing ? <Pause className="h-6 w-6" fill="currentColor" /> : <Play className="h-6 w-6 translate-x-0.5" fill="currentColor" />}</button>
                <button type="button" className={button} disabled={at === scenes.length - 1} onClick={() => go(at + 1)} aria-label={tx("Próxima cena")}><SkipForward className="h-5 w-5" /></button>
              </div>
              <div className="flex">
                <button type="button" className={cn(button, "text-sm font-bold tabular-nums")} onClick={() => setRate(RATES[(RATES.indexOf(rate) + 1) % RATES.length])} aria-label={`${tx("Velocidade")} ${rate}x`}>{String(rate).replace(".", ",")}x</button>
                <button type="button" className={cn(button, "max-sm:hidden")} onClick={full} aria-label={tx("Tela cheia")}><Maximize className="h-5 w-5" /></button>
              </div>
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
