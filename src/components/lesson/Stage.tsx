import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { ExplorerFigure } from "@/components/board/ExplorerFigure";
import { MathText } from "@/components/board/MathText";
import { tx } from "@/i18n/tx";
import { startValues } from "@/lib/explorers";
import { caption, type Scene } from "@/lib/lessonScene";
import { cn } from "@/lib/utils";
import { FilmScene } from "./FilmScene";

type Of<K extends Scene["kind"]> = Extract<Scene, { kind: K }>;

/** Lousa da aula simples: o título e as frases vão sendo escritos conforme a voz fala. */
function BoardScene({ scene, progress }: { scene: Of<"board">; progress: number }) {
  return (
    <div className="absolute inset-x-0 top-0 grid h-[78%] place-items-center overflow-y-auto px-6 pt-16 sm:px-12">
      <div className="w-full max-w-3xl">
        {scene.title && <p className="lv-write text-balance font-display text-3xl font-bold leading-tight text-board-chalk sm:text-5xl">{scene.title}</p>}
        <ul className="mt-6 space-y-4 sm:mt-8">
          {scene.lines.map((l, i) => scene.cues[i] <= progress + 0.001 && <li key={i} className="lv-write text-pretty text-lg leading-8 text-board-chalk/90 sm:text-2xl sm:leading-10">{l}</li>)}
        </ul>
      </div>
    </div>
  );
}

function CalcScene({ scene, progress }: { scene: Of<"calc">; progress: number }) {
  const now = scene.cues.reduce((n, c, i) => (c <= progress + 0.001 ? i : n), 0);
  return (
    <div className="absolute inset-x-0 top-0 grid h-[76%] place-items-center px-6 sm:px-12">
      <div className="flex w-full max-w-4xl flex-col items-center justify-center gap-6 sm:flex-row sm:gap-12">
        <ol className="min-w-0 max-w-full space-y-4 sm:space-y-6">
          {scene.steps.map((s, i) => scene.cues[i] <= progress + 0.001 && (
            <li key={i} className={cn("transition-[opacity,transform] duration-500", i === now ? "opacity-100" : "origin-left scale-[0.8] opacity-55")}>
              {s.note && <p className="lv-fade text-base text-board-chalk/75 sm:text-lg">{s.note}</p>}
              <div className="overflow-x-auto overflow-y-hidden pb-1"><div className="lv-write w-max"><MathText value={s.math} className={cn("text-board-chalk", s.math.length > 22 ? "text-2xl sm:text-4xl" : "text-4xl sm:text-6xl")} /></div></div>
              {i === scene.steps.length - 1 && i === now && <svg viewBox="0 0 300 14" preserveAspectRatio="none" className="h-3 w-full" aria-hidden="true"><path d="M4 9 Q80 2 150 7 T296 5" fill="none" stroke="hsl(var(--board-accent))" strokeWidth="5" strokeLinecap="round" pathLength={1} className="lv-draw" style={{ animationDelay: "1s" }} /></svg>}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

/** O modelo se mexe sozinho durante a cena, para mostrar o que muda. */
function ModelScene({ scene, playing }: { scene: Of<"model">; playing: boolean }) {
  const [values, setValues] = useState(scene.values);
  const k = useRef(0);
  useEffect(() => {
    if (!playing || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => {
      k.current += 0.09;
      setValues(startValues(scene.model, Object.fromEntries(scene.model.params.map((p, i) => [p.key, scene.values[p.key] + Math.sin(k.current + i * 0.9) * (p.max - p.min) * 0.22]))));
    }, 90);
    return () => window.clearInterval(id);
  }, [playing, scene]);
  return (
    <div className="absolute inset-x-0 top-0 grid h-[76%] place-items-center px-6">
      <div className="w-full max-w-md text-center sm:max-w-xl"><ExplorerFigure id={scene.model.id} values={values} label={tx(scene.model.title)} /><MathText value={tx(scene.model.results(values).slice(-1)[0])} className="mt-3 block text-xl text-board-chalk sm:text-3xl" /></div>
    </div>
  );
}

function QuizScene({ scene, progress }: { scene: Of<"quiz">; progress: number }) {
  const [mine, setMine] = useState<number | null>(null);
  const open = progress >= scene.reveal || mine !== null;
  return (
    <div className="absolute inset-x-0 top-0 grid h-[78%] place-items-center overflow-y-auto px-5 py-3">
      <div className="w-full max-w-2xl">
        <div className="mb-5 flex items-center gap-4 sm:mb-7">
          <svg viewBox="0 0 60 60" className="h-12 w-12 shrink-0 sm:h-16 sm:w-16" aria-hidden="true"><circle cx="30" cy="30" r="25" fill="none" stroke="#fff" strokeOpacity="0.2" strokeWidth="7" /><circle cx="30" cy="30" r="25" fill="none" stroke="#ffcf4a" strokeWidth="7" strokeLinecap="round" pathLength={1} strokeDasharray="1" strokeDashoffset={open ? 1 : Math.min(1, progress / scene.reveal)} transform="rotate(-90 30 30)" style={{ transition: "stroke-dashoffset .2s linear" }} /><text x="30" y="31" textAnchor="middle" dominantBaseline="central" fontSize="28" fontWeight="800" fill="#fff">?</text></svg>
          <p className="text-balance font-display text-xl font-bold leading-snug text-white sm:text-3xl">{scene.question}</p>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 sm:gap-4">
          {scene.options.map((o, i) => {
            const right = open && i === scene.right, wrong = open && mine === i && i !== scene.right;
            return (
              <button key={i} type="button" disabled={open} onClick={() => setMine(i)} style={{ animationDelay: `${i * 0.18}s` }}
                className={cn("lv-in flex min-h-14 items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left font-semibold text-white transition-colors sm:text-lg", right ? "border-emerald-300 bg-emerald-500/85" : wrong ? "border-rose-300 bg-rose-500/80" : open ? "border-white/15 bg-white/5 opacity-60" : "border-white/30 bg-white/10 hover:bg-white/20")}>
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/90 text-sm font-extrabold text-slate-900">{right ? <Check className="h-4 w-4" strokeWidth={4} /> : wrong ? <X className="h-4 w-4" strokeWidth={4} /> : "ABCD"[i]}</span>
                <span className="min-w-0 break-words">{o}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/** O palco: a cena avança conforme `progress` (0 a 1). */
export function Stage({ scene, progress, playing }: { scene: Scene; progress: number; playing: boolean }) {
  const root = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ W: 1600, H: 900 });
  useLayoutEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => setBox({ W: Math.max(1, el.clientWidth), H: Math.max(1, el.clientHeight) });
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={root} className={cn("lv-stage absolute inset-0 overflow-hidden bg-board-surface", !playing && "lv-paused")}>
      {scene.kind === "film" && scene.svg ? <FilmScene svg={scene.svg} cues={scene.cues} progress={progress} playing={playing} box={box} label={caption(scene.say)} />
        : scene.kind === "calc" ? <CalcScene scene={scene} progress={progress} />
        : scene.kind === "board" ? <BoardScene scene={scene} progress={progress} />
        : scene.kind === "model" ? <ModelScene scene={scene} playing={playing} />
        : scene.kind === "quiz" ? <>
          {scene.svg && <FilmScene svg={scene.svg} cues={[]} progress={1} playing={playing} box={box} label="" />}
          <div className="absolute inset-0 bg-slate-950/80" />
          <QuizScene scene={scene} progress={progress} />
        </> : null}
    </div>
  );
}
