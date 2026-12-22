import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useTranslation } from "react-i18next";
import { AudioLines, Captions, Loader2, Maximize, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX, X } from "lucide-react";
import type { StudyContent } from "@/types/study";
import { BuddyArt } from "@/components/buddys/BuddyArt";
import { Stage } from "@/components/lesson/Stage";
import { VoicePicker } from "@/components/profile/VoicePicker";
import { useBuddys } from "@/hooks/useBuddys";
import { useAiProfile, useStudyProfile } from "@/hooks/useStudyProfile";
import { speciesById } from "@/lib/buddys";
import { lessonAudio, lessonTrack, type LessonTrack, type Slice } from "@/lib/lessonAudio";
import { caption, captionAt, type Scene } from "@/lib/lessonScene";
import { lessonFilm } from "@/lib/lessonFilm";
import { buildScenes, sceneSeconds, spokenLines } from "@/lib/lessonVideo";
import { naturalVoice, speak } from "@/lib/speech";
import type { LessonVoice } from "@/lib/studyProfile";
import { cn } from "@/lib/utils";
import { tx } from "@/i18n/tx";

type Sound = { kind: "track" | "none" | "unavailable" } | { kind: "browser"; voice: SpeechSynthesisVoice };
const RATES = [1, 1.25, 1.5, 0.75];
/** Tempo máximo esperando o roteiro do filme; depois disso entra a aula simples, feita no próprio aparelho. */
const FILM_LIMIT = 70_000;

/** Videoaula do Buddy: um filme animado e narrado, feito com o material do aluno. */
export default function LessonPlayer({ content, tema, open, onOpenChange }: { content: Partial<StudyContent>; tema: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const { i18n } = useTranslation();
  const lang = i18n.language || "pt";
  const aiProfile = useAiProfile();
  const { profile, save } = useStudyProfile();
  const { state } = useBuddys();
  const host = speciesById(state.active ?? "") ?? speciesById("calculino");

  const [scenes, setScenes] = useState<Scene[] | null>(null);
  const [voice, setVoice] = useState<LessonVoice>(profile.voice ?? "f");
  const [sound, setSound] = useState<Sound>({ kind: "track" });
  const [begun, setBegun] = useState(false);
  const [at, setAt] = useState(0);
  const [progress, setProgress] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [buffering, setBuffering] = useState(true);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [captions, setCaptions] = useState(true);
  const [rate, setRate] = useState(1);
  const [choosing, setChoosing] = useState(false);
  /** Muda a cada pulo de cena, para o relógio recomeçar mesmo na cena atual. */
  const [jump, setJump] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  const atRef = useRef(0);
  const progressRef = useRef(0);
  progressRef.current = progress;
  const seek = useRef<(() => void) | null>(null);
  const want = useRef<{ scene: number } | { time: number } | null>({ scene: 0 });

  const move = useCallback((n: number) => { atRef.current = n; setAt(n); setProgress(0); }, []);

  // 1. O filme chega cena por cena. Se a IA não responder, a aula sai do próprio material, na lousa.
  useEffect(() => {
    if (!open) return;
    let live = true;
    setScenes(null); setBegun(false); setEnded(false); setPlaying(true); setSound({ kind: "track" }); move(0);
    want.current = { scene: 0 };
    const film = lessonFilm(content, tema, lang, aiProfile());
    const simple = () => { live = false; setScenes(buildScenes(content, tema, { watch: tx("Agora veja o desenho se mexer."), mistake: tx("Cuidado com este erro comum"), avoid: tx("Faça assim"), end: tx("Agora é a sua vez de praticar!") })); };
    const update = () => { if (!live) return; if (film.state === "failed") simple(); else if (film.scenes) setScenes(film.scenes); };
    const off = film.subscribe(update), limit = window.setTimeout(() => { if (live && !film.scenes) simple(); }, FILM_LIMIT);
    update();
    return () => { live = false; off(); window.clearTimeout(limit); };
  }, [open, content, tema, lang, aiProfile, move]);

  // 2. A voz começa a chegar assim que há roteiro.
  // Um desenho novo não muda a fala, então a mesma narração continua.
  const script = useMemo(() => (scenes ? JSON.stringify(spokenLines(scenes, lang)) : ""), [scenes, lang]);
  const lines = useMemo(() => (script ? (JSON.parse(script) as string[]) : null), [script]);
  const scenesRef = useRef(scenes);
  scenesRef.current = scenes;
  const track: LessonTrack | null = useMemo(() => (open && lines && sound.kind === "track" ? lessonTrack(lines, voice, lang) : null), [open, lines, sound.kind, voice, lang]);

  /** Sem a voz do servidor: usa a do navegador se for boa; senão, só a legenda. */
  const giveUp = useCallback(async () => {
    want.current = null;
    const own = await naturalVoice(lang);
    setSound((s) => (s.kind !== "track" ? s : own ? { kind: "browser", voice: own } : { kind: "unavailable" }));
    setBuffering(false); setBegun(true); setProgress(0); setJump((j) => j + 1);
  }, [lang]);

  const count = scenes?.length ?? 0;
  const scene = scenes?.[Math.min(at, count - 1)];
  /** A voz alcançou uma cena que ainda está sendo desenhada: espera por ela. */
  const undrawn = scene?.kind === "film" && !scene.svg;

  // 3. Com a faixa, o áudio é o relógio: toca trecho por trecho enquanto o resto ainda é gerado.
  useEffect(() => {
    if (!track || !lines) return;
    const el = lessonAudio(), count = lines.length;
    let slice: Slice | null = null, live = true, over = false;
    const load = () => {
      const w = want.current;
      if (!live || !w) return;
      const from = "time" in w ? w.time : track.starts[w.scene];
      const next = from === undefined ? null : track.slice(from);
      if (next) {
        if (slice) URL.revokeObjectURL(slice.url);
        slice = next; want.current = null;
        el.src = next.url;
        setBuffering(false); setBegun(true);
        setJump((j) => j + 1);
      } else if (track.state === "failed") void giveUp();
      else if (track.state === "ready") { over = true; setEnded(true); setPlaying(false); setBuffering(false); }
      else setBuffering(true);
    };
    const onEnd = () => { if (slice) { want.current = { time: slice.to }; load(); } };
    let shown = -1;
    const tick = () => {
      if (!slice || want.current || over) return;
      const t = slice.from + el.currentTime, starts = track.starts;
      let n = atRef.current;
      // Só avança: enquanto a voz chega, o começo das cenas ainda pode ser ajustado um pouco.
      while (n + 1 < Math.min(starts.length, count) && starts[n + 1] <= t + 0.02) n++;
      if (n !== atRef.current) { atRef.current = n; setAt(n); shown = -1; }
      const to = starts[n + 1] ?? (track.state === "ready" ? track.seconds : starts[n] + sceneSeconds(scenesRef.current![n]));
      const p = Math.max(0, Math.min(1, (t - (starts[n] ?? t)) / Math.max(1, to - (starts[n] ?? 0))));
      if (Math.abs(p - shown) > 0.012) { shown = p; setProgress(p); }
    };
    const clock = window.setInterval(tick, 60);
    const off = track.subscribe(load);
    el.addEventListener("ended", onEnd);
    want.current ??= { scene: atRef.current };
    load();
    const reload = () => { over = false; shown = -1; load(); };
    seek.current = reload;
    return () => { live = false; seek.current = null; off(); window.clearInterval(clock); el.removeEventListener("ended", onEnd); el.pause(); if (slice) URL.revokeObjectURL(slice.url); };
  }, [track, lines, giveUp]);

  useEffect(() => {
    if (!track) return;
    const el = lessonAudio();
    el.muted = muted; el.defaultPlaybackRate = rate; el.playbackRate = rate;
    if (!playing || ended || buffering || undrawn || choosing) { el.pause(); return; }
    let live = true;
    // O iPhone só toca depois de um toque: nesse caso fica pausado, com o botão de continuar.
    el.play().catch((e: DOMException) => { if (live && e.name === "NotAllowedError") setPlaying(false); });
    return () => { live = false; };
  }, [track, playing, ended, buffering, undrawn, choosing, muted, rate, jump]);

  // 4. Sem a faixa, um relógio simples conduz a cena (com a voz do navegador, quando houver uma boa).
  const silent = sound.kind !== "track";
  const browser = sound.kind === "browser" && !muted ? sound.voice : null;
  const running = open && playing && !ended && !undrawn && !choosing;
  useEffect(() => {
    const all = scenesRef.current;
    if (!silent || !running || !all || !lines) return;
    const total = sceneSeconds(all[at]) / rate, began = performance.now(), from = browser ? 0 : progressRef.current * total;
    let over = false, gap = 0;
    const next = () => { if (over) return; over = true; if (at + 1 < all.length) move(at + 1); else { setProgress(1); setEnded(true); setPlaying(false); } };
    const stop = browser ? speak(lines[at], browser, rate, () => { gap = window.setTimeout(next, 450); }) : undefined;
    const clock = window.setInterval(() => {
      const passed = from + (performance.now() - began) / 1000;
      setProgress(Math.min(1, passed / total));
      // Com voz, a cena termina quando a fala acaba; o relógio só entra se o navegador não falar.
      if (passed > (browser ? total * 2.2 + 4 : total)) next();
    }, 80);
    return () => { over = true; window.clearInterval(clock); window.clearTimeout(gap); stop?.(); };
  }, [silent, running, lines, at, browser, rate, jump, move]);

  const go = (n: number) => {
    if (!count) return;
    const next = Math.max(0, Math.min(count - 1, n));
    setEnded(false); move(next);
    if (track) { want.current = { scene: next }; lessonAudio().pause(); seek.current?.(); } else setJump((j) => j + 1);
  };
  const toggle = () => { if (ended) { go(0); setPlaying(true); } else setPlaying((p) => !p); };
  const skipVoice = () => { want.current = null; setSound({ kind: "none" }); setBuffering(false); setBegun(true); };
  const pickVoice = (v: LessonVoice) => {
    void save({ voice: v });
    if (v !== voice || silent) { want.current = { scene: at }; setProgress(0); setBuffering(true); setVoice(v); setSound({ kind: "track" }); setMuted(false); setEnded(false); setPlaying(true); }
  };
  const full = () => { if (document.fullscreenElement) void document.exitFullscreen(); else void stage.current?.requestFullscreen?.().catch(() => {}); };

  const active = running && !buffering;
  const button = "grid h-11 w-11 shrink-0 place-items-center rounded-full text-white transition-colors hover:bg-white/15 disabled:opacity-30";
  const showCaption = captions || sound.kind === "unavailable";

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Content ref={stage} aria-describedby={undefined} className="lesson-player fixed inset-0 z-[70] flex flex-col overflow-hidden bg-slate-950 text-white outline-none"
          onKeyDown={(e) => {
            if ((e.target as HTMLElement).closest("[role=radiogroup]")) return;
            if (e.key === "ArrowRight") go(at + 1); else if (e.key === "ArrowLeft") go(at - 1);
            else if (e.key === " " && !(e.target as HTMLElement).closest("button")) { e.preventDefault(); toggle(); }
          }}>
          <div className="relative min-h-0 flex-1">
            {scene && begun && !undrawn ? <Stage key={at} scene={scene} progress={progress} playing={active} /> : (
              <div className="lv-stage absolute inset-0 overflow-hidden bg-board-surface">
                <div className="relative grid h-full place-items-center px-6 text-center">
                  <div role="status">
                    {host && <div aria-hidden="true" className="lv-float mx-auto w-fit"><BuddyArt species={host} stage="filhote" size={150} /></div>}
                    <p className="mt-6 text-balance font-display text-2xl font-bold sm:text-4xl">{tema}</p>
                    <p className="mt-4 flex items-center justify-center gap-2.5 text-white/85 sm:text-lg"><Loader2 className="h-5 w-5 animate-spin" />{tx(begun ? "Desenhando a próxima cena…" : scenes && !undrawn ? "Preparando a voz…" : "Desenhando a sua aula…")}</p>
                    <div className="mx-auto mt-5 h-1.5 w-56 overflow-hidden rounded-full bg-white/15"><div className="lv-load h-full rounded-full bg-[#ffcf4a]" /></div>
                    {!begun && scenes && !undrawn && <button type="button" onClick={skipVoice} className="mt-4 min-h-11 px-4 text-sm font-semibold text-white/85 underline-offset-4 hover:underline">{tx("Assistir sem voz")}</button>}
                  </div>
                </div>
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-0 top-0 flex h-16 items-center gap-3 bg-gradient-to-b from-slate-950/70 to-transparent px-4">
              <DialogPrimitive.Title className="min-w-0 flex-1 truncate font-semibold drop-shadow">{tx("Videoaula")}: {tema}</DialogPrimitive.Title>
              <DialogPrimitive.Close className={cn(button, "pointer-events-auto bg-slate-950/40")} aria-label={tx("Fechar")}><X className="h-5 w-5" /></DialogPrimitive.Close>
            </div>
            {begun && scene && !undrawn && (
              <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-2 px-3 pb-3 sm:gap-4 sm:px-6 sm:pb-5">
                {host && <div aria-hidden="true" className={cn("shrink-0 drop-shadow-xl", active && "motion-safe:animate-[lesson-talk_0.55s_ease-in-out_infinite]")}><BuddyArt species={host} stage="filhote" size={92} /></div>}
                {(showCaption || buffering) && (
                  <div className="mb-2 min-w-0 max-w-3xl rounded-2xl rounded-bl-sm bg-slate-950/75 px-4 py-2.5 backdrop-blur-sm sm:mx-auto sm:px-5">
                    {sound.kind === "unavailable" && at === 0 && <p role="status" className="text-sm text-[#ffcf4a]">{tx("A voz está indisponível agora. Acompanhe pela legenda.")}</p>}
                    {buffering ? <p role="status" className="flex items-center gap-2 text-sm sm:text-base"><Loader2 className="h-4 w-4 animate-spin" />{tx("Preparando a voz…")}</p>
                      : <p className="line-clamp-3 text-pretty text-sm font-medium leading-6 sm:text-lg sm:leading-7"><span className="sr-only">{caption(scene.say)}</span><span aria-hidden="true">{captionAt(scene.say, progress)}</span></p>}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="relative shrink-0 bg-slate-950 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
            {choosing && (
              <div className="absolute inset-x-3 bottom-full mb-3 rounded-2xl border border-white/15 bg-slate-900 p-4 shadow-2xl sm:left-6 sm:right-auto sm:w-[30rem]">
                <div className="mb-3 flex items-center justify-between gap-3"><p className="font-semibold">{tx("Voz das videoaulas")}</p><button type="button" className={button} onClick={() => setChoosing(false)} aria-label={tx("Fechar")}><X className="h-5 w-5" /></button></div>
                <VoicePicker value={voice} onChange={(v) => { pickVoice(v); setChoosing(false); }} />
              </div>
            )}
            <div className="mx-auto flex h-7 max-w-4xl gap-1" role="group" aria-label={tx("Cenas da aula")}>
              {(scenes ?? []).map((_, i) => (
                <button key={i} type="button" onClick={() => go(i)} aria-label={`${tx("Cena")} ${i + 1}`} aria-current={i === at} className="flex min-w-0 flex-1 items-center"><span className="h-1.5 w-full overflow-hidden rounded-full bg-white/20"><span className="block h-full bg-[#ffcf4a]" style={{ width: `${i < at ? 100 : i === at ? progress * 100 : 0}%` }} /></span></button>
              ))}
            </div>
            <div className="mx-auto flex max-w-4xl items-center justify-between">
              <div className="flex">
                <button type="button" className={button} disabled={!begun || sound.kind === "none" || sound.kind === "unavailable"} onClick={() => setMuted((m) => !m)} aria-pressed={!muted} aria-label={tx(muted ? "Ligar a voz" : "Desligar a voz")}>{!muted && (track || browser) ? <Volume2 className="h-5 w-5" /> : <VolumeX className="h-5 w-5" />}</button>
                <button type="button" className={button} disabled={!begun} onClick={() => setChoosing((c) => !c)} aria-expanded={choosing} aria-label={tx("Escolher a voz")}><AudioLines className="h-5 w-5" /></button>
                <button type="button" className={cn(button, !captions && "opacity-50")} onClick={() => setCaptions((c) => !c)} aria-pressed={captions} aria-label={tx("Legenda")}><Captions className="h-5 w-5" /></button>
              </div>
              <div className="flex items-center">
                <button type="button" className={button} disabled={!begun || at === 0} onClick={() => go(at - 1)} aria-label={tx("Cena anterior")}><SkipBack className="h-5 w-5" /></button>
                <button type="button" disabled={!begun} onClick={toggle} aria-label={tx(ended ? "Ver de novo" : playing ? "Pausar" : "Continuar")} className="grid h-14 w-14 place-items-center rounded-full bg-white text-slate-950 transition-transform active:scale-[0.96] disabled:opacity-40">{ended ? <RotateCcw className="h-6 w-6" /> : playing ? <Pause className="h-6 w-6" fill="currentColor" /> : <Play className="h-6 w-6 translate-x-0.5" fill="currentColor" />}</button>
                <button type="button" className={button} disabled={!begun || at >= count - 1} onClick={() => go(at + 1)} aria-label={tx("Próxima cena")}><SkipForward className="h-5 w-5" /></button>
              </div>
              <div className="flex sm:w-[8.25rem] sm:justify-end">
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
