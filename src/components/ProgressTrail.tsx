import { useEffect, useMemo, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { motion, AnimatePresence } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Lock, Coins, Info, BookOpen, Check, Crown, Sparkles, X, Gift, Target, ChevronDown } from 'lucide-react';
import { getRankForAchievements, getRankDisplayName, getNextRank } from '@/lib/ranks';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { useCredits } from '@/hooks/useCredits';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { tx } from '@/i18n/tx';
import { useAchievementData, availableIcons, TrailNodeDef, loadUserCompletedAchievements } from '@/hooks/useAchievements';

const typeGradient: Record<string, string> = {
  challenge: 'from-primary to-secondary',
  quiz: 'from-secondary to-accent',
  milestone: 'from-accent to-primary',
  reward: 'from-primary to-accent',
  boss: 'from-destructive to-primary',
  secret: 'from-muted to-accent',
  event: 'from-secondary to-primary',
  legendary: 'from-accent to-secondary',
};

interface ProgressTrailProps {
  open: boolean;
  onClose: () => void;
}

const buildPath = (from: TrailNodeDef, to: TrailNodeDef) => {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const cx1 = from.x + dx * 0.35;
  const cy1 = from.y + dy * 0.1;
  const cx2 = to.x - dx * 0.35;
  const cy2 = to.y - dy * 0.1;
  return `M ${from.x} ${from.y} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${to.x} ${to.y}`;
};

export const ProgressTrail = ({ open, onClose }: ProgressTrailProps) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { credits } = useCredits();
  const { toast } = useToast();
  const { nodes: trailNodes } = useAchievementData();
  const { isBuddy } = useSubscription();
  const navigate = useNavigate();

  const [completedIds, setCompletedIds] = useState<number[]>([]);
  const [translatedNodes, setTranslatedNodes] = useState<Record<string, Record<number, { title: string; objective: string }>>>({});
  const [, setTranslatingLang] = useState<string | null>(null);
  const [tab, setTab] = useState<'classic' | 'premium'>('classic');
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const currentLang = i18n.language;

  // Translate trail nodes when language is not pt-BR
  const translateTrailNodes = useCallback(async (lang: string, nodes: TrailNodeDef[]) => {
    if (lang === 'pt-BR' || lang === 'pt' || translatedNodes[lang]) return;
    setTranslatingLang(lang);
    try {
      const toTranslate: Record<string, string> = {};
      nodes.forEach(n => {
        toTranslate[`title_${n.id}`] = n.title;
        toTranslate[`obj_${n.id}`] = n.objective || '';
      });
      const { data, error } = await supabase.functions.invoke('translate-content', {
        body: { content: toTranslate, targetLanguage: lang },
      });
      if (!error && data) {
        const mapped: Record<number, { title: string; objective: string }> = {};
        nodes.forEach(n => {
          mapped[n.id] = {
            title: data[`title_${n.id}`] || n.title,
            objective: data[`obj_${n.id}`] || n.objective || '',
          };
        });
        setTranslatedNodes(prev => ({ ...prev, [lang]: mapped }));
      }
    } catch (e) {
      console.error('Trail translation error:', e);
    }
    setTranslatingLang(null);
  }, [translatedNodes]);

  useEffect(() => {
    if (open && currentLang !== 'pt-BR' && currentLang !== 'pt' && trailNodes.length > 0) {
      translateTrailNodes(currentLang, trailNodes);
    }
  }, [open, currentLang, trailNodes, translateTrailNodes]);

  const getNodeText = useCallback((node: TrailNodeDef) => {
    const lang = currentLang;
    if (lang === 'pt-BR' || lang === 'pt') return { title: node.title, objective: node.objective || '' };
    const translated = translatedNodes[lang]?.[node.id];
    return translated || { title: node.title, objective: node.objective || '' };
  }, [currentLang, translatedNodes]);

  const classicNodes = useMemo(() => trailNodes.filter((node) => !node.buddyOnly), [trailNodes]);
  const premiumNodes = useMemo(() => trailNodes.filter((node) => node.buddyOnly), [trailNodes]);
  const isPremiumTab = tab === 'premium';

  // Ordena a trilha como uma jornada: profundidade (pais antes dos filhos) e depois id.
  const activeNodes = useMemo(() => {
    const list = isPremiumTab ? premiumNodes : classicNodes;
    const byId = new Map(list.map((n) => [n.id, n]));
    const depth = new Map<number, number>();
    const getDepth = (n: TrailNodeDef, seen = new Set<number>()): number => {
      if (depth.has(n.id)) return depth.get(n.id)!;
      if (seen.has(n.id)) return 0;
      seen.add(n.id);
      const parents = n.parents.map((id) => byId.get(id)).filter(Boolean) as TrailNodeDef[];
      const d = parents.length ? Math.max(...parents.map((p) => getDepth(p, seen))) + 1 : 0;
      depth.set(n.id, d);
      return d;
    };
    return [...list].sort((a, b) => getDepth(a) - getDepth(b) || a.id - b.id);
  }, [isPremiumTab, premiumNodes, classicNodes]);

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const completedCount = useMemo(() => activeNodes.filter((node) => completedSet.has(node.id)).length, [activeNodes, completedSet]);
  const classicDone = useMemo(() => classicNodes.filter((n) => completedSet.has(n.id)).length, [classicNodes, completedSet]);

  useEffect(() => {
    if (!open || !user) { if (!user) setCompletedIds([]); return; }
    let alive = true;
    const loadProgress = async () => {
      try {
        const ids = await loadUserCompletedAchievements(user.id);
        if (alive) setCompletedIds(ids);
      } catch { /* mantém o último estado */ }
    };
    void loadProgress();
    // Tempo real + eventos do app (sem polling periódico, que pesava no celular).
    const channel = supabase
      .channel(`user-achievements-${user.id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_achievements', filter: `user_id=eq.${user.id}` }, loadProgress)
      .subscribe();
    const events = ['achievement_unlocked', 'achievements_updated', 'trail_nodes_updated'];
    events.forEach((e) => window.addEventListener(e, loadProgress));
    return () => {
      alive = false;
      events.forEach((e) => window.removeEventListener(e, loadProgress));
      supabase.removeChannel(channel);
    };
  }, [open, user]);

  useEffect(() => { if (!open) setSelectedId(null); }, [open]);

  const isNodeLocked = useCallback((node: TrailNodeDef) => {
    if (node.buddyOnly && !isBuddy) return true;
    return node.parents.length > 0 && !node.parents.every((parentId) => completedSet.has(parentId));
  }, [completedSet, isBuddy]);

  const handleNodeClick = (node: TrailNodeDef) => {
    setSelectedId((prev) => (prev === node.id ? null : node.id));
    if (!user) toast({ title: t('trail.createAccount', 'Crie uma conta'), description: t('trail.loginToSave', 'Faça login para salvar seu progresso!') });
  };

  const progressPercent = activeNodes.length > 0 ? (completedCount / activeNodes.length) * 100 : 0;
  const selectedNode = useMemo(() => activeNodes.find((node) => node.id === selectedId) || null, [activeNodes, selectedId]);
  const premiumBlocked = isPremiumTab && !isBuddy;
  const nextNode = useMemo(() => activeNodes.find((n) => !completedSet.has(n.id) && !isNodeLocked(n)) ?? null, [activeNodes, completedSet, isNodeLocked]);
  const earned = useMemo(() => activeNodes.filter((n) => completedSet.has(n.id)).reduce((s, n) => s + (n.creditReward || 0), 0), [activeNodes, completedSet]);
  const rank = getRankForAchievements(classicDone);
  const nextRank = getNextRank(rank);

  // Capítulos: na trilha clássica, um por nível (Bronze I, Bronze II…); na Buddy, etapas de 6.
  type Chapter = { key: string; title: string; emoji: string; textColor: string; nodes: TrailNodeDef[] };
  const chapters = useMemo<Chapter[]>(() => {
    const out: Chapter[] = [];
    activeNodes.forEach((n, i) => {
      let key: string, title: string, emoji: string, textColor: string;
      if (isPremiumTab) {
        const step = Math.floor(i / 6) + 1;
        key = `p${step}`; title = `${t('trail.stage', 'Etapa')} ${step}`; emoji = '👑'; textColor = 'text-accent';
      } else {
        const r = getRankForAchievements(i + 1);
        key = `${r.key}-${r.subTier}`; title = getRankDisplayName(r, t); emoji = r.emoji; textColor = r.textColor;
      }
      const last = out[out.length - 1];
      if (last && last.key === key) last.nodes.push(n);
      else out.push({ key, title, emoji, textColor, nodes: [n] });
    });
    return out;
  }, [activeNodes, isPremiumTab, t]);
  const currentChapterIdx = useMemo(() => {
    const i = chapters.findIndex((c) => c.nodes.some((n) => !completedSet.has(n.id)));
    return i === -1 ? chapters.length - 1 : i;
  }, [chapters, completedSet]);
  const [openChapters, setOpenChapters] = useState<Record<string, boolean>>({});
  const isOpen = (c: Chapter, i: number) => openChapters[c.key] ?? i === currentChapterIdx;

  const accent = isPremiumTab ? 'var(--accent)' : 'var(--primary)';
  const accent2 = isPremiumTab ? 'var(--buddy)' : 'var(--secondary)';
  const CH_TINTS = isPremiumTab ? ['38 92% 55%', '25 95% 58%', '174 72% 45%'] : ['217 91% 60%', '174 72% 45%', '262 83% 64%', '199 89% 52%', '330 80% 60%', '38 92% 55%'];
  const R = 30, C = 2 * Math.PI * R;

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="flex max-h-[92dvh] w-[96vw] max-w-2xl flex-col gap-0 overflow-hidden rounded-3xl lg:h-[88dvh] lg:max-w-5xl xl:max-w-6xl min-[1800px]:max-w-7xl border-foreground/10 bg-background p-0 [&>button.absolute]:right-5 [&>button.absolute]:top-5 [&>button.absolute]:z-10">
        <div className="flex-1 overflow-y-auto overscroll-contain lg:grid lg:min-h-0 lg:grid-cols-[minmax(340px,400px)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
          <DialogHeader className="space-y-0 px-5 pb-4 pt-5 text-left lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-foreground/10 lg:pb-6"
            style={{ background: `linear-gradient(160deg, hsl(${accent} / 0.22), hsl(${accent2} / 0.06) 55%, transparent)` }}>
            <DialogTitle className="sr-only">{t('trail.title', 'Trilha de Conquistas')}</DialogTitle>
            <DialogDescription className="sr-only">{t('trail.description', 'Sua trilha de conquistas e progresso')}</DialogDescription>

            <span className="lb-pill w-fit" style={{ ['--tint' as string]: isPremiumTab ? '38 92% 55%' : '217 91% 60%' }}>
              {isPremiumTab ? <Crown className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
              {isPremiumTab ? t('trail.tabPremium', 'Trilha Buddy') : t('trail.tabClassic', 'Trilha clássica')}
            </span>
            <div className="mt-3 flex items-center gap-4">
              <div className="relative h-[84px] w-[84px] shrink-0">
                <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
                  <circle cx="38" cy="38" r={R} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth="7" />
                  <circle cx="38" cy="38" r={R} fill="none" stroke={`url(#trail-ring-${tab})`} strokeWidth="7" strokeLinecap="round"
                    strokeDasharray={C} strokeDashoffset={C - (C * progressPercent) / 100} style={{ transition: 'stroke-dashoffset .6s ease' }} />
                  <defs><linearGradient id={`trail-ring-${tab}`} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={`hsl(${accent})`} /><stop offset="1" stopColor={`hsl(${accent2})`} /></linearGradient></defs>
                </svg>
                <span className="absolute inset-0 grid place-items-center text-3xl">{isPremiumTab ? '👑' : rank.emoji}</span>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-2xl font-black leading-tight sm:text-3xl">
                  {isPremiumTab ? t('trail.tabPremium', 'Trilha Buddy') : <span className={rank.textColor}>{getRankDisplayName(rank, t)}</span>}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  <span className="font-bold text-foreground tabular-nums">{completedCount}</span>/{activeNodes.length} {t('trail.completedPlural', 'conquistas')} · {Math.round(progressPercent)}%
                </p>
                {!isPremiumTab && nextRank && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{t('trail.nextLevel', 'Próximo nível')}: {nextRank.emoji} {getRankDisplayName(nextRank, t)}</p>
                )}
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2.5 rounded-2xl bg-background/70 px-3 py-2.5 ring-1 ring-foreground/10">
                <Coins className="h-5 w-5 text-accent" />
                <div><p className="font-display text-lg font-black leading-none tabular-nums">{credits ?? '…'}</p><p className="text-[11px] text-muted-foreground">{t('credits.label', 'Créditos')}</p></div>
              </div>
              <div className="flex items-center gap-2.5 rounded-2xl bg-background/70 px-3 py-2.5 ring-1 ring-foreground/10">
                <Gift className="h-5 w-5 text-secondary" />
                <div><p className="font-display text-lg font-black leading-none tabular-nums">+{earned}</p><p className="text-[11px] text-muted-foreground">{t('trail.earned', 'ganhos na trilha')}</p></div>
              </div>
            </div>

            <div className="mt-4 flex rounded-full bg-foreground/5 p-1">
              {(['classic', 'premium'] as const).map((k) => (
                <button key={k} type="button" onClick={() => { setTab(k); setSelectedId(null); setOpenChapters({}); }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-semibold transition-all ${tab === k ? 'bg-background text-foreground shadow' : 'text-muted-foreground hover:text-foreground'}`}>
                  {k === 'premium' ? <Crown className="h-4 w-4 text-accent" /> : <BookOpen className="h-4 w-4 text-primary" />}
                  {k === 'premium' ? t('trail.tabPremium', 'Trilha Buddy') : t('trail.tabClassic', 'Trilha clássica')}
                </button>
              ))}
            </div>
            <nav aria-label={tx('Capítulos')} className="mt-5 hidden space-y-0.5 lg:block">
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{tx('Capítulos')}</p>
              {chapters.map((ch, ci) => {
                const done = ch.nodes.filter((n) => completedSet.has(n.id)).length;
                const complete = done === ch.nodes.length;
                const future = ci > currentChapterIdx;
                const tint = CH_TINTS[ci % CH_TINTS.length];
                return (
                  <button key={ch.key} type="button"
                    onClick={() => { setOpenChapters((p) => ({ ...p, [ch.key]: true })); window.setTimeout(() => document.getElementById(`trail-ch-${ch.key}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 30); }}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left transition-colors hover:bg-foreground/5 ${ci === currentChapterIdx ? 'bg-foreground/5' : ''} ${future ? 'opacity-60' : ''}`}>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-sm" style={{ background: `hsl(${tint} / 0.18)` }}>
                      {complete ? <Check className="h-4 w-4" style={{ color: `hsl(${tint})` }} strokeWidth={3} /> : future ? <Lock className="h-3.5 w-3.5 text-muted-foreground" /> : ch.emoji}
                    </span>
                    <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${ch.textColor}`}>{ch.title}</span>
                    <span className="h-1 w-12 shrink-0 overflow-hidden rounded-full bg-foreground/10"><span className="block h-full rounded-full" style={{ width: `${(done / ch.nodes.length) * 100}%`, background: `hsl(${tint})` }} /></span>
                    <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{done}/{ch.nodes.length}</span>
                  </button>
                );
              })}
            </nav>
          </DialogHeader>

          <div className="space-y-3 px-4 pb-6 pt-2 sm:px-5 lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain lg:pt-5">
            {!user && (
              <div className="flex items-center gap-2 rounded-2xl bg-primary/10 p-3 text-sm ring-1 ring-primary/30">
                <Info className="h-4 w-4 shrink-0 text-primary" /> {t('trail.loginToSave', 'Faça login para salvar seu progresso!')}
              </div>
            )}

            {premiumBlocked && (
              <div className="tint-card p-5 text-center" style={{ ['--tint' as string]: '38 92% 55%' }}>
                <p className="flex items-center justify-center gap-1.5 font-display text-lg font-bold"><Crown className="h-5 w-5 text-accent" />{t('trail.buddyOnly', 'Desafios exclusivos Buddy')}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t('trail.buddyOnlyHint', 'Assine o Plano Buddy para desbloquear os desafios premium da trilha.')}</p>
                <Button className="pro-cta mt-3 rounded-full font-bold" onClick={() => { onClose(); navigate('/pro'); }}>
                  <Crown className="mr-1.5 h-4 w-4" />{t('trail.unlockPremium', 'Desbloquear trilha Buddy')}
                </Button>
              </div>
            )}

            {nextNode && (
              <button type="button" onClick={() => handleNodeClick(nextNode)}
                className="tint-card flex w-full items-center gap-4 p-4 text-left transition-transform hover:-translate-y-0.5"
                style={{ ['--tint' as string]: isPremiumTab ? '38 92% 55%' : '217 91% 60%' }}>
                <span className="tint-icon h-12 w-12"><Target className="h-6 w-6" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{t('trail.nextGoal', 'Seu próximo objetivo')}</span>
                  <span className="block font-display text-lg font-bold leading-tight">{getNodeText(nextNode).title}</span>
                  <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">{getNodeText(nextNode).objective || t('trail.defaultObjective', 'Continue usando o app para desbloquear essa conquista.')}</span>
                </span>
                <span className="shrink-0 rounded-full bg-accent/20 px-3 py-1.5 text-sm font-black text-accent">+{nextNode.creditReward}</span>
              </button>
            )}

            {chapters.map((ch, ci) => {
              const done = ch.nodes.filter((n) => completedSet.has(n.id)).length;
              const complete = done === ch.nodes.length;
              const future = ci > currentChapterIdx;
              const open = isOpen(ch, ci);
              const tint = CH_TINTS[ci % CH_TINTS.length];
              return (
                <section key={ch.key} id={`trail-ch-${ch.key}`} className={`scroll-mt-4 overflow-hidden rounded-3xl ring-1 transition-opacity ${future ? 'opacity-60 ring-foreground/10' : 'ring-foreground/10'}`}
                  style={{ background: ci === currentChapterIdx ? `linear-gradient(160deg, hsl(${tint} / 0.18), hsl(var(--card)) 60%)` : 'hsl(var(--card))' }}>
                  <button type="button" onClick={() => setOpenChapters((p) => ({ ...p, [ch.key]: !open }))} aria-expanded={open}
                    className="flex w-full items-center gap-3 p-4 text-left">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-2xl" style={{ background: `hsl(${tint} / 0.18)` }}>
                      {complete ? <Check className="h-6 w-6" style={{ color: `hsl(${tint})` }} strokeWidth={3} /> : future ? <Lock className="h-5 w-5 text-muted-foreground" /> : ch.emoji}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={`font-display text-base font-bold ${ch.textColor}`}>{ch.title}</span>
                        {ci === currentChapterIdx && !complete && <span className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white" style={{ background: `hsl(${tint})` }}>{t('trail.current', 'Agora')}</span>}
                      </span>
                      <span className="mt-1.5 flex items-center gap-2">
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-foreground/10">
                          <span className="block h-full rounded-full transition-all duration-500" style={{ width: `${(done / ch.nodes.length) * 100}%`, background: `hsl(${tint})` }} />
                        </span>
                        <span className="text-xs font-semibold tabular-nums text-muted-foreground">{done}/{ch.nodes.length}</span>
                      </span>
                    </span>
                    <ChevronDown className={`h-5 w-5 shrink-0 text-muted-foreground transition-transform ${open ? 'rotate-180' : ''}`} />
                  </button>

                  {open && (
                    <div className="grid grid-cols-2 gap-2 px-3 pb-3 sm:grid-cols-3 lg:[grid-template-columns:repeat(auto-fit,minmax(190px,1fr))]">
                      {ch.nodes.map((node) => {
                        const Icon = availableIcons[node.iconName] || availableIcons.BookOpen;
                        const isCompleted = completedSet.has(node.id);
                        const isLocked = isNodeLocked(node);
                        const isNext = nextNode?.id === node.id;
                        const isSelected = selectedId === node.id;
                        return (
                          <button key={node.id} type="button" onClick={() => handleNodeClick(node)}
                            className={`relative flex flex-col items-start gap-2 rounded-2xl p-3 text-left transition-all active:scale-[0.97] ${isCompleted ? '' : isLocked ? 'bg-foreground/[0.03]' : 'bg-background/60'}`}
                            style={{
                              background: isCompleted ? `linear-gradient(150deg, hsl(${tint} / 0.3), hsl(${tint} / 0.08))` : undefined,
                              boxShadow: isSelected ? `inset 0 0 0 2px hsl(${tint})` : isNext ? `inset 0 0 0 1.5px hsl(${tint} / 0.8), 0 8px 20px -12px hsl(${tint})` : 'inset 0 0 0 1px hsl(var(--foreground) / 0.08)',
                            }}>
                            <span className="flex w-full items-center justify-between">
                              <span className="grid h-9 w-9 place-items-center rounded-xl"
                                style={{ background: isCompleted ? `hsl(${tint})` : isLocked ? 'hsl(var(--muted))' : `hsl(${tint} / 0.18)`, color: isCompleted ? 'white' : isLocked ? 'hsl(var(--muted-foreground))' : `hsl(${tint})` }}>
                                {isCompleted ? <Check className="h-5 w-5" strokeWidth={3} /> : isLocked ? <Lock className="h-4 w-4" /> : <Icon className="h-5 w-5" />}
                              </span>
                              <span className={`text-xs font-bold tabular-nums ${isCompleted ? 'text-muted-foreground line-through' : 'text-accent'}`}>+{node.creditReward}</span>
                            </span>
                            <span className={`text-sm font-semibold leading-snug ${isLocked && !isCompleted ? 'text-muted-foreground' : ''}`}>{getNodeText(node).title}</span>
                            {isNext && <span className="lb-ink text-[11px] font-bold" style={{ color: `hsl(${tint})` }}>● {t('trail.inProgress', 'Em andamento')}</span>}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        </div>

        <AnimatePresence>
          {selectedNode && (
            <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.18 }}
              className="border-t border-foreground/10 bg-card px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-white" style={{ background: `linear-gradient(135deg, hsl(${accent}), hsl(${accent2}))` }}>
                  {(() => { const I = availableIcons[selectedNode.iconName] || availableIcons.BookOpen; return <I className="h-5 w-5" />; })()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold">{getNodeText(selectedNode).title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{getNodeText(selectedNode).objective || t('trail.defaultObjective', 'Continue usando o app para desbloquear essa conquista.')}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="gap-1 rounded-full border-accent/40 text-accent"><Gift className="h-3 w-3" /> +{selectedNode.creditReward} {t('credits.label', 'créditos')}</Badge>
                    <Badge variant="outline" className="rounded-full">
                      {completedSet.has(selectedNode.id) ? `✓ ${t('trail.completed', 'Concluído')}` : isNodeLocked(selectedNode) ? t('trail.lockedHint', 'Conclua as anteriores primeiro') : t('trail.inProgress', 'Em andamento')}
                    </Badge>
                    {selectedNode.buddyOnly && !isBuddy && (
                      <Button size="sm" className="h-7 rounded-full bg-accent text-background hover:bg-accent/90" onClick={() => { onClose(); navigate('/pro'); }}>{t('trail.unlockPremium', 'Desbloquear trilha Buddy')}</Button>
                    )}
                  </div>
                </div>
                <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0 rounded-full" onClick={() => setSelectedId(null)} aria-label={t('common.close', 'Fechar')}><X className="h-4 w-4" /></Button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  );
};