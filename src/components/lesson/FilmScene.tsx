import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { cleanDrawing } from "@/lib/filmDrawing";
import { cn } from "@/lib/utils";

type Timed = SVGAnimationElement & { beginElementAt(offset: number): void };

/** Cena desenhada em SVG pela IA: cada parte entra, ou se transforma, quando a narração chega nela. */
export function FilmScene({ svg, cues, progress, playing, box: { W, H }, label }: { svg: string; cues: number[]; progress: number; playing: boolean; box: { W: number; H: number }; label: string }) {
  const root = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  const markup = useMemo(() => cleanDrawing(svg), [svg]);

  useLayoutEffect(() => {
    const el = root.current;
    if (!el || !markup) return;
    el.replaceChildren(document.importNode(markup, true));
    shown.current = 0;
    // Quem pede menos movimento vê só as mudanças que explicam a matéria.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) el.querySelectorAll('[repeatCount="indefinite"]').forEach((n) => n.remove());
    el.querySelectorAll<SVGElement>("[data-beat]").forEach((n) => { if (!("beginElementAt" in n)) n.style.opacity = "0"; });
  }, [markup]);

  // Em telas em pé mostra o miolo da cena e mais céu e chão; nas largas, a cena toda.
  useLayoutEffect(() => {
    const el = root.current?.firstElementChild;
    if (!el) return;
    const ratio = W / H;
    if (ratio >= 1.35) el.setAttribute("viewBox", `${800 - 495 * ratio} -65 ${990 * ratio} 990`);
    else { const w = 1070, h = w / ratio; el.setAttribute("viewBox", `265 ${390 - h * 0.42} ${w} ${h}`); }
  }, [markup, W, H]);

  useEffect(() => {
    const svgEl = root.current?.firstElementChild as SVGSVGElement | null;
    if (!svgEl) return;
    // Se o desenho tem mais viradas do que a fala marcou, as que sobram se espalham até o fim.
    const last = Math.max(0, ...Array.from(svgEl.querySelectorAll<SVGElement>("[data-beat]"), (n) => Number(n.dataset.beat)));
    const when = (b: number) => cues[b - 1] ?? (cues[cues.length - 1] ?? 0.1) + (0.85 - (cues[cues.length - 1] ?? 0.1)) * ((b - cues.length) / (last - cues.length + 1));
    for (let b = shown.current + 1; b <= last && when(b) <= progress + 0.001; b++) { shown.current = b; svgEl.querySelectorAll<SVGElement>(`[data-beat="${b}"]`).forEach((n) => {
      if ("beginElementAt" in n) { try { (n as unknown as Timed).beginElementAt(Number(n.dataset.wait) || 0); } catch { /* animação incompleta */ } return; }
      n.style.transition = "opacity .7s ease-out"; n.style.opacity = "";
      n.querySelectorAll<SVGElement>("[data-inner]").forEach((a) => { try { (a as unknown as Timed).beginElementAt(Number(a.dataset.wait) || 0); } catch { /* idem */ } });
    }); }
  }, [progress, cues, markup]);

  useEffect(() => {
    const svgEl = root.current?.firstElementChild as SVGSVGElement | null;
    if (playing) svgEl?.unpauseAnimations?.(); else svgEl?.pauseAnimations?.();
  }, [playing, markup]);

  return <div ref={root} role="img" aria-label={label} className={cn("absolute inset-0 font-display [&>svg]:h-full [&>svg]:w-full", !label && "[&_text]:hidden")} aria-hidden={!label} />;
}
