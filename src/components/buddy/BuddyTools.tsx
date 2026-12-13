import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Loader2, Layers, FileText, ListChecks, RotateCcw, Sparkles, Network, CalendarDays, Rocket, Download, Save, Trash2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/hooks/use-toast';

import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { BuddyMaterial, BuddyTool, SavedBuddyMaterial, materialText } from '@/lib/buddyPractice';
import { FocusTimer } from './FocusTimer';
import { FlashcardDeck } from './practice/FlashcardDeck';
import { QuizRunner } from './practice/QuizRunner';
import { MindMapView } from './practice/MindMapView';
import { MissionStory } from './practice/MissionStory';
import { tx } from "@/i18n/tx";
type Tool = BuddyTool;

interface Flashcard { front: string; back: string; emoji?: string; tag?: string; tip?: string }
interface SummaryData {
  title?: string;
  bullets?: string[];
  keyTerms?: { term: string; definition: string }[];
  conclusion?: string;
}
interface QuizQuestion { question: string; options: string[]; correctIndex: number; explanation?: string }

export const BuddyTools = () => {
  const { t, i18n } = useTranslation();
  const { toast } = useToast();
  const { user } = useAuth();
  const { isBuddy } = useSubscription();
  const [count, setCount] = useState(8);
  const [level, setLevel] = useState('intermediate');
  const [extra, setExtra] = useState<BuddyMaterial | null>(null);
  const [mastered, setMastered] = useState<Record<number, boolean>>({});
  const [onlyReview, setOnlyReview] = useState(false);
  const [saved, setSaved] = useState<SavedBuddyMaterial[]>([]);
  const [completedDays, setCompletedDays] = useState<Record<number, boolean>>({});
  const [picks, setPicks] = useState<Record<number, number>>({});
  const storageKey = user ? `buddy-materials:${user.id}` : null;
  const pending = useRef(false);
  useEffect(() => {
    try { setSaved(storageKey ? JSON.parse(localStorage.getItem(storageKey) || '[]') : []); }
    catch { setSaved([]); }
  }, [storageKey]);
  const persist = (items: SavedBuddyMaterial[]) => {
    if (!storageKey) return;
    try { localStorage.setItem(storageKey, JSON.stringify(items)); setSaved(items); }
    catch { toast({title:t('buddy.pro.storageError'),variant:'destructive'}); }
  };
  const [params] = useSearchParams();
  const initialTool = params.get('tool');
  const [topic, setTopic] = useState(() => (params.get('topic') || '').slice(0, 120));
  const [tool, setTool] = useState<Tool>(() => (['flashcards','summary','quiz','map','review','mission'].includes(initialTool || '') ? initialTool as Tool : 'flashcards'));
  const [loading, setLoading] = useState(false);
  const [cards, setCards] = useState<Flashcard[] | null>(null);
  const [flipped, setFlipped] = useState<Record<number, boolean>>({});
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [quiz, setQuiz] = useState<QuizQuestion[] | null>(null);
  const [answers, setAnswers] = useState<Record<number, number>>({});

  const hasResult = Boolean(cards || summary || quiz || extra);
  const canGenerate = topic.trim().length >= 2;

  const reset = () => {
    setPicks({});
    setCards(null);
    setSummary(null);
    setQuiz(null);
    setFlipped({});
    setAnswers({});
    setExtra(null); setMastered({}); setOnlyReview(false); setCompletedDays({});
  };

  const run = async () => {
    if (!canGenerate || pending.current || !isBuddy) return;
    pending.current = true;
    setLoading(true);
    reset();

    try {
      const { data, error } = await supabase.functions.invoke('buddy-tools', {
        body: { tool, topic: topic.trim(), language: i18n.language, count, level },
      });
      if (error || !data?.data || data.error) throw new Error('generation_failed');
      if (tool === 'flashcards') setCards(data.data.cards);
      if (tool === 'summary') setSummary(data.data);
      if (tool === 'quiz') setQuiz(data.data.questions);
      if (tool === 'map' || tool === 'review' || tool === 'mission') setExtra(data.data);
    } catch {
      toast({title:t('buddy.tools.error'),description:t('buddy.tools.errorHint'),variant:'destructive'});
    } finally { pending.current = false; setLoading(false); }
  };
  const resultData: BuddyMaterial = cards ? {cards} : quiz ? {questions:quiz} : summary ?? extra ?? {};
  const saveResult = () => persist([{id:crypto.randomUUID(),topic,tool,data:resultData,createdAt:new Date().toISOString()}, ...saved].slice(0,50));
  const download = () => {
    const url = URL.createObjectURL(new Blob([materialText(topic,resultData)], {type:'text/plain;charset=utf-8'}));
    const link = document.createElement('a'); link.href = url; link.download = 'buddy-study.txt'; link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  };

  const tools: { key: Tool; label: string; desc: string; icon: typeof Layers; tint: string }[] = [
    { key: 'flashcards', label: t('buddy.tools.flashcards', 'Flashcards'), desc: t('buddy.tools.flashcardsDesc', 'Cartões de pergunta e resposta'), icon: Layers, tint: '217 91% 60%' },
    { key: 'quiz', label: t('buddy.tools.quiz', 'Quiz'), desc: t('buddy.tools.quizDesc', 'Perguntas com correção na hora'), icon: ListChecks, tint: '262 83% 62%' },
    { key: 'map', label: t('buddy.pro.map'), desc: t('buddy.pro.mapDesc'), icon: Network, tint: '174 72% 45%' },
    { key: 'summary', label: t('buddy.tools.summary', 'Resumo inteligente'), desc: t('buddy.tools.summaryDesc', 'Pontos-chave em poucos itens'), icon: FileText, tint: '199 89% 52%' },
    { key: 'review', label: t('buddy.pro.review'), desc: t('buddy.pro.reviewDesc'), icon: CalendarDays, tint: '38 92% 55%' },
    { key: 'mission', label: t('buddy.pro.mission'), desc: t('buddy.pro.missionDesc'), icon: Rocket, tint: '330 80% 60%' },
  ];
  const active = tools.find((x) => x.key === tool)!;
  const toolLabel = (k: Tool) => tools.find((x) => x.key === k)?.label ?? k;
  const daysDone = Object.values(completedDays).filter(Boolean).length;

  return (
    <div className="space-y-6" data-testid="buddy-tools">
      {/* ===== Estúdio: escolher ferramenta ===== */}
      <section className="space-y-3">
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-accent">{tx("Estúdio Pro")}</p>
            <h2 className="font-display text-2xl font-black sm:text-3xl">{tx("O que vamos criar hoje?")}</h2>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
          {tools.map(({ key, label, desc, icon: Icon, tint }) => {
            const on = tool === key;
            return (
              <button
                key={key}
                type="button"
                disabled={loading}
                aria-pressed={on}
                onClick={() => { setTool(key); reset(); }}
                className={`group relative overflow-hidden rounded-2xl border p-3.5 text-left transition-all duration-200 active:scale-[0.98] disabled:opacity-60 ${on ? 'border-transparent' : 'border-foreground/10 bg-card/50 hover:-translate-y-0.5 hover:border-foreground/20'}`}
                style={on ? { background: `linear-gradient(150deg, hsl(${tint} / 0.32), hsl(${tint} / 0.08))`, boxShadow: `inset 0 0 0 1.5px hsl(${tint} / 0.7), 0 14px 30px -18px hsl(${tint} / 0.9)` } : undefined}
              >
                <span className="mb-2 grid h-9 w-9 place-items-center rounded-xl text-white shadow-lg" style={{ background: `linear-gradient(135deg, hsl(${tint}), hsl(${tint} / 0.65))` }}>
                  <Icon className="h-[18px] w-[18px]" />
                </span>
                <p className="font-display text-sm font-bold leading-tight sm:text-base">{label}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{desc}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* ===== Compositor: tema + opções ===== */}
      <section className="liquid-glass space-y-4 rounded-3xl p-4 sm:p-5" style={{ boxShadow: `inset 0 0 0 1px hsl(${active.tint} / 0.25)` }}>
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <active.icon className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2" style={{ color: `hsl(${active.tint})` }} />
            <Input
              maxLength={200}
              disabled={loading}
              aria-label={t('buddy.tools.step2', 'Sobre qual tema?')}
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) void run(); }}
              placeholder={t('buddy.tools.placeholder', 'Ex.: Revolução Francesa, funções quadráticas...')}
              className="h-12 rounded-2xl pl-12 text-base"
            />
          </div>
          <Button
            onClick={() => void run()}
            disabled={loading || !canGenerate}
            className="h-12 shrink-0 gap-2 rounded-2xl px-6 font-bold text-white"
            style={{ background: `linear-gradient(135deg, hsl(${active.tint}), hsl(${active.tint} / 0.7))` }}
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            {loading ? 'Criando…' : `Criar ${active.label.toLowerCase()}`}
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-muted-foreground">{t('buddy.pro.level')}</span>
            <div className="flex rounded-full bg-foreground/5 p-1">
              {['basic', 'intermediate', 'advanced'].map((v) => (
                <button key={v} type="button" disabled={loading} onClick={() => setLevel(v)}
                  className={`rounded-full px-3 py-1 text-xs font-semibold transition-colors ${level === v ? 'bg-background text-foreground shadow' : 'text-muted-foreground hover:text-foreground'}`}>
                  {t(`buddy.pro.${v}`)}
                </button>
              ))}
            </div>
          </div>
          {tool === 'mission' && (
            <p className="text-xs font-medium text-muted-foreground">
              {level === 'basic' ? tx("5 capítulos · fácil · 3 vidas") : level === 'intermediate' ? tx("8 capítulos · médio · 4 vidas") : tx("12 capítulos ou mais · avançado · 5 vidas")}
            </p>
          )}
          {(tool === 'quiz' || tool === 'flashcards') && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">{t('buddy.pro.count')}</span>
              <div className="flex rounded-full bg-foreground/5 p-1">
                {[8, 12, 20].map((v) => (
                  <button key={v} type="button" disabled={loading} onClick={() => setCount(v)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold tabular-nums transition-colors ${count === v ? 'bg-background text-foreground shadow' : 'text-muted-foreground hover:text-foreground'}`}>
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ===== Carregando ===== */}
      {loading && (
        <div className="liquid-glass flex items-center gap-4 rounded-3xl p-5" role="status">
          <span className="relative grid h-12 w-12 shrink-0 place-items-center">
            <span className="absolute inset-0 animate-ping rounded-2xl opacity-30" style={{ background: `hsl(${active.tint})` }} />
            <span className="relative grid h-12 w-12 place-items-center rounded-2xl text-white" style={{ background: `linear-gradient(135deg, hsl(${active.tint}), hsl(${active.tint} / 0.6))` }}>
              <active.icon className="h-6 w-6" />
            </span>
          </span>
          <div>
            <p className="font-display font-bold">Criando {active.label.toLowerCase()} sobre “{topic.trim()}”</p>
            <p className="text-sm text-muted-foreground">{tx("Leva só alguns segundos…")}</p>
          </div>
        </div>
      )}

      {/* ===== Resultado ===== */}
      {hasResult && !loading && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto min-w-0 truncate font-display text-lg font-bold">{active.label} · <span className="text-muted-foreground">{topic}</span></p>
            <Button variant="outline" size="sm" onClick={saveResult} className="gap-1.5 rounded-full"><Save className="h-4 w-4" />{t('buddy.pro.save')}</Button>
            <Button variant="outline" size="sm" onClick={download} className="gap-1.5 rounded-full"><Download className="h-4 w-4" />{t('buddy.pro.download')}</Button>
            <Button variant="ghost" size="sm" onClick={reset} className="gap-1.5 rounded-full"><RotateCcw className="h-4 w-4" />{t('buddy.tools.clear', 'Limpar')}</Button>
          </div>

          {cards && cards.length > 0 && <FlashcardDeck key={cards.map(c => c.front).join('|')} cards={cards} />}
          {quiz && quiz.length > 0 && <QuizRunner key={quiz.map(q => q.question).join('|')} questions={quiz} />}
          {extra?.branches && <MindMapView title={extra.title || topic} branches={extra.branches} />}
          {extra?.scenes && <MissionStory key={extra.scenes.map(s => s.situation).join('|')} mission={{ scenes: extra.scenes, title: extra.title, intro: extra.intro, badge: extra.badge }} />}

          {summary && (
            <article className="liquid-glass space-y-5 rounded-3xl p-5 sm:p-6">
              {summary.title && <h3 className="font-display text-xl font-black sm:text-2xl">{summary.title}</h3>}
              <ol className="space-y-3">
                {(summary.bullets ?? []).map((b, i) => (
                  <li key={i} className="flex gap-3">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-primary/15 text-xs font-black text-primary">{i + 1}</span>
                    <span className="pt-0.5 leading-relaxed">{b}</span>
                  </li>
                ))}
              </ol>
              {(summary.keyTerms ?? []).length > 0 && (
                <div className="grid gap-2 sm:grid-cols-2">
                  {(summary.keyTerms ?? []).map((k, i) => (
                    <div key={i} className="rounded-2xl border border-secondary/25 bg-secondary/10 p-3">
                      <p className="text-sm font-bold text-secondary">{k.term}</p>
                      <p className="text-sm text-foreground/85">{k.definition}</p>
                    </div>
                  ))}
                </div>
              )}
              {summary.conclusion && <p className="rounded-2xl bg-accent/10 p-4 text-sm font-medium leading-relaxed">💡 {summary.conclusion}</p>}
            </article>
          )}

          {extra?.days && (
            <article className="liquid-glass space-y-4 rounded-3xl p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-display text-xl font-black">{extra.title}</h3>
                <span className="rounded-full bg-accent/15 px-3 py-1 text-xs font-bold tabular-nums text-accent">{daysDone}/{extra.days.length} dias</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-foreground/10">
                <div className="h-full rounded-full bg-gradient-to-r from-accent to-secondary transition-all duration-500" style={{ width: `${(daysDone / extra.days.length) * 100}%` }} />
              </div>
              <ol className="relative space-y-3 border-l-2 border-dashed border-foreground/15 pl-5">
                {extra.days.map((day, i) => {
                  const done = Boolean(completedDays[i]);
                  return (
                    <li key={i} className={`relative rounded-2xl border p-4 transition-colors ${done ? 'border-secondary/40 bg-secondary/10' : 'border-foreground/10 bg-card/40'}`}>
                      <span className={`absolute -left-[31px] top-4 grid h-5 w-5 place-items-center rounded-full text-[10px] font-black ${done ? 'bg-secondary text-secondary-foreground' : 'bg-muted text-muted-foreground'}`}>{done ? '✓' : day.day}</span>
                      <label className="flex cursor-pointer items-start gap-3">
                        <input type="checkbox" className="mt-1 h-4 w-4 accent-[hsl(var(--secondary))]" checked={done} onChange={(e) => setCompletedDays((p) => ({ ...p, [i]: e.target.checked }))} />
                        <span className="font-bold">Dia {day.day} · {day.goal}</span>
                      </label>
                      <ul className="mt-2 space-y-1 pl-7 text-sm text-foreground/85">{day.tasks.map((task, j) => <li key={j} className="list-disc">{task}</li>)}</ul>
                      <p className="mt-2 pl-7 text-sm text-muted-foreground">🔎 {day.check}</p>
                    </li>
                  );
                })}
              </ol>
            </article>
          )}
        </section>
      )}

      {/* ===== Biblioteca ===== */}
      <section id="pro-library" className="scroll-mt-6 space-y-3">
        <div>
          <h3 className="font-display text-lg font-bold">{t('buddy.pro.library')}</h3>
          <p className="text-xs text-muted-foreground">{t('buddy.pro.localOnly')}</p>
        </div>
        {saved.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-foreground/15 p-5 text-center text-sm text-muted-foreground">{t('buddy.pro.empty')}</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {saved.map((item) => {
              const meta = tools.find((x) => x.key === item.tool) ?? tools[0];
              return (
                <div key={item.id} className="group flex items-center gap-3 rounded-2xl border border-foreground/10 bg-card/50 p-3 transition-colors hover:border-foreground/20">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: `linear-gradient(135deg, hsl(${meta.tint}), hsl(${meta.tint} / 0.6))` }}>
                    <meta.icon className="h-5 w-5" />
                  </span>
                  <button
                    type="button"
                    disabled={loading}
                    className="min-w-0 flex-1 text-left"
                    onClick={() => { reset(); setTopic(item.topic); setTool(item.tool); if (item.tool === 'flashcards') setCards(item.data.cards ?? []); else if (item.tool === 'quiz') setQuiz(item.data.questions ?? []); else if (item.tool === 'summary') setSummary(item.data); else setExtra(item.data); }}
                  >
                    <p className="truncate font-semibold">{item.topic}</p>
                    <p className="text-xs text-muted-foreground">{toolLabel(item.tool)} · {new Date(item.createdAt).toLocaleDateString(i18n.language)}</p>
                  </button>
                  <Button size="icon" variant="ghost" aria-label={t('buddy.pro.remove')} onClick={() => persist(saved.filter((s) => s.id !== item.id))}><Trash2 className="h-4 w-4" /></Button>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ===== Foco ===== */}
      <section id="pro-focus" className="scroll-mt-6"><FocusTimer /></section>
    </div>
  );
};