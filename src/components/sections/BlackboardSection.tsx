import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDown, ChevronDown, Play, RefreshCw, SlidersHorizontal } from 'lucide-react';
import type { StudyContent } from '@/types/study';
import { isBoardEquation, readableBoardMath } from '@/lib/boardMath';
import { buildBoardLesson } from '@/lib/boardLesson';
import { takeVideoRequest } from '@/lib/videoRequest';
import { primeLessonAudio } from '@/lib/lessonAudio';
import { lessonFilm } from '@/lib/lessonFilm';
import { useAiProfile } from '@/hooks/useStudyProfile';
import { tx } from '@/i18n/tx';
import { MathText } from '@/components/board/MathText';
import { CalcSteps } from '@/components/board/CalcSteps';
import { Explorer } from '@/components/board/Explorer';

const LessonPlayer = lazy(() => import('@/components/board/LessonPlayer'));

interface Props { content: Partial<StudyContent>; tema: string }

/** The board uses the actual lesson's reasoning; it never invents calculations. */
export function BlackboardSection({ content, tema }: Props) {
  const { t, i18n } = useTranslation();
  const aiProfile = useAiProfile();
  const { quadroNegro: data, resumo: summary, objetivo: objective } = content;
  const steps = content.demonstracoes?.passos;
  const [playing, setPlaying] = useState(false);
  useEffect(() => { if (takeVideoRequest(tema)) setPlaying(true); }, [tema]);
  // Quem para no quadro costuma abrir a videoaula: o filme já vai sendo desenhado.
  const board = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = board.current;
    if (!el || !('IntersectionObserver' in window)) return;
    let timer = 0;
    const watch = new IntersectionObserver(([entry]) => {
      window.clearTimeout(timer);
      if (entry.isIntersecting) timer = window.setTimeout(() => { watch.disconnect(); lessonFilm(content, tema, i18n.language || 'pt', aiProfile()); }, 4000);
    });
    watch.observe(el);
    return () => { window.clearTimeout(timer); watch.disconnect(); };
  }, [content, tema, i18n.language, aiProfile]);
  const [exploring, setExploring] = useState(false);
  const { calc, explorer } = useMemo(() => buildBoardLesson(content as StudyContent, tema), [content, tema]);

  const generated = Array.isArray(data?.linhas) ? data.linhas.filter(line => typeof line?.texto === 'string' && line.texto.trim()).slice(0, 7) : [];
  const fallbackSteps = Array.isArray(steps) ? steps.slice(0, 5).map(step => ({
    titulo: step.titulo,
    texto: [step.conceito?.trim(), step.exemplo?.trim()].filter(Boolean).join('\n'),
  })).filter(line => line.texto) : [];
  const lines = generated.length ? generated : fallbackSteps.length ? fallbackSteps : [
    { titulo: objective?.titulo, texto: objective?.conteudo || '' },
    { titulo: summary?.titulo, texto: summary?.conteudo || '' },
  ].filter(line => line.texto.trim());
  const nodes = (Array.isArray(data?.esquema?.nos) ? data.esquema.nos : []).filter(node => typeof node?.rotulo === 'string' && node.rotulo.trim()).slice(0, 5);

  if (!lines.length && !calc) return null;

  const written = (
    <ol className="space-y-6">
      {lines.map((line, index) => (
        <li key={index} className="flex gap-3 sm:gap-4">
          <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-board-chalk text-sm font-bold text-board-surface">{index + 1}</span>
          <div className="min-w-0 flex-1">
            {line.titulo && <h5 className="mb-1.5 font-display text-base font-bold text-board-chalk sm:text-lg">{line.titulo}</h5>}
            <div className="space-y-2 text-sm leading-7 text-board-chalk/75 sm:text-base">
              {line.texto.split(/\n+/).filter(Boolean).map((part, i) => {
                const readable = readableBoardMath(part);
                return isBoardEquation(readable)
                  ? <div key={i} className="overflow-x-auto py-1"><MathText value={readable} className="text-xl text-board-chalk sm:text-2xl" /></div>
                  : <p key={i} className="break-words [overflow-wrap:anywhere]">{readable}</p>;
              })}
            </div>
          </div>
        </li>
      ))}
    </ol>
  );

  return (
    <section aria-label={data?.titulo || t('sections.steps')}>
      <div ref={board} className="chalkboard overflow-hidden rounded-xl border-[4px] border-board-frame p-4 sm:p-8">
        <div className="mb-7 flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-sm text-board-chalk/60">{tx("Quadro")}</p>
            <h3 className="mt-0.5 break-words font-display text-xl font-bold text-board-chalk sm:text-2xl">{calc ? calc.title || tx("Passos da resolução") : data?.titulo || tema}</h3>
            {calc && <p className="mt-0.5 text-sm text-board-chalk/60">{calc.steps.length} {tx("passos")}</p>}
          </div>
          <button type="button" onClick={() => { primeLessonAudio(); setPlaying(true); }} className="flex h-12 shrink-0 items-center gap-2 rounded-full bg-board-chalk px-3.5 font-semibold text-board-surface transition-transform active:scale-[0.96] print:hidden sm:px-5">
            <Play className="h-5 w-5" fill="currentColor" aria-hidden="true" /><span className="max-sm:sr-only">{tx("Assistir à videoaula")}</span>
          </button>
        </div>

        {calc ? <CalcSteps calc={calc} /> : (
          <>
            {nodes.length >= 2 && (
              <div className="mb-8 grid gap-2 sm:grid-cols-[repeat(auto-fit,minmax(130px,1fr))]">
                {nodes.map((node, index) => (
                  <div key={index} className="relative flex min-w-0 flex-col items-center gap-2 text-center">
                    <div className="flex w-full flex-1 flex-col justify-center rounded-2xl border border-board-chalk/15 bg-board-chalk/5 px-3 py-3">
                      <span className="break-words text-sm font-semibold text-board-chalk">{readableBoardMath(node.rotulo)}</span>
                      {node.detalhe && <span className="mt-1 break-words text-xs leading-5 text-board-chalk/65">{readableBoardMath(node.detalhe)}</span>}
                    </div>
                    {index < nodes.length - 1 && data?.esquema?.tipo !== 'comparacao' && <ArrowDown className="h-4 w-4 text-board-accent sm:absolute sm:-right-3 sm:top-1/2 sm:z-10 sm:-translate-y-1/2 sm:-rotate-90" aria-hidden="true" />}
                  </div>
                ))}
                {data?.esquema?.tipo === 'ciclo' && <RefreshCw className="mx-auto mt-1 h-4 w-4 text-board-soft sm:col-span-full" aria-hidden="true" />}
              </div>
            )}
            {written}
          </>
        )}
        {data?.conclusao && <p className="mt-7 text-pretty text-base font-semibold leading-7 text-board-accent">{readableBoardMath(data.conclusao)}</p>}

        {explorer && (
          <div className="mt-7 print:hidden">
            {exploring ? <div className="border-t border-board-chalk/15 pt-7"><Explorer model={explorer.model} initial={explorer.values} /></div> : (
              <button type="button" onClick={() => setExploring(true)} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-board-chalk/20 px-5 py-2.5 font-semibold text-board-chalk transition-colors hover:bg-board-chalk/10">
                <SlidersHorizontal className="h-4 w-4 text-board-accent" aria-hidden="true" />{tx("Explicar de forma interativa")}
              </button>
            )}
          </div>
        )}
        {calc && lines.length > 0 && (
          <details className="group mt-3">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-center gap-1.5 text-sm font-medium text-board-chalk/70 hover:text-board-chalk [&::-webkit-details-marker]:hidden">
              {tx("Ver explicação escrita")}<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
            </summary>
            <div className="pt-5">{written}</div>
          </details>
        )}
      </div>
      {playing && <Suspense fallback={null}><LessonPlayer content={content} tema={tema} open={playing} onOpenChange={setPlaying} /></Suspense>}
    </section>
  );
}
