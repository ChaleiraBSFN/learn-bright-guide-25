import { useEffect, useMemo, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { motion, AnimatePresence } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Lock, Coins, Info, BookOpen, Check, Crown, Sparkles, X, Gift, Target, Flag } from 'lucide-react';
import { getRankForAchievements, getRankDisplayName, getNextRank } from '@/lib/ranks';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { useCredits } from '@/hooks/useCredits';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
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

  // Geometria da jornada: coluna de 320px, nós em zigue-zague suave.
  const COL = 320, ROW = 118, TOP = 70;
  const pos = (i: number) => ({ x: COL / 2 + Math.sin(i * 0.85) * 92, y: TOP + i * ROW });
  const pathD = activeNodes.map((_, i) => {
    const { x, y } = pos(i);
    if (i === 0) return `M ${x} ${y}`;
    const p = pos(i - 1);
    const my = (p.y + y) / 2;
    return `C ${p.x} ${my}, ${x} ${my}, ${x} ${y}`;
  }).join(' ');
  const lastDoneIdx = activeNodes.reduce((acc, n, i) => (completedSet.has(n.id) ? i : acc), -1);
  const doneD = activeNodes.slice(0, lastDoneIdx + 2 > activeNodes.length ? activeNodes.length : lastDoneIdx + 1).map((_, i) => {
    const { x, y } = pos(i);
    if (i === 0) return `M ${x} ${y}`;
    const p = pos(i - 1); const my = (p.y + y) / 2;
    return `C ${p.x} ${my}, ${x} ${my}, ${x} ${y}`;
  }).join(' ');
  const mapH = TOP + Math.max(activeNodes.length - 1, 0) * ROW + 120;

  const accent = isPremiumTab ? 'var(--accent)' : 'var(--primary)';
  const accent2 = isPremiumTab ? 'var(--buddy)' : 'var(--secondary)';
  const R = 30, C = 2 * Math.PI * R;

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="flex max-h-[94vh] w-[96vw] max-w-2xl flex-col gap-0 overflow-hidden rounded-3xl border-foreground/10 bg-background p-0">
        <DialogHeader className="relative overflow-hidden border-b border-foreground/10 px-5 pb-4 pt-5 text-left"
          style={{ background: `linear-gradient(150deg, hsl(${accent} / 0.22), hsl(${accent2} / 0.06) 60%, transparent)` }}>
          <DialogTitle className="sr-only">{t('trail.title', 'Trilha de Conquistas')}</DialogTitle>
          <DialogDescription className="sr-only">{t('trail.description', 'Sua trilha de conquistas e progresso')}</DialogDescription>

          <div className="flex items-center gap-4">
            <div className="relative h-[76px] w-[76px] shrink-0">
              <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
                <circle cx="38" cy="38" r={R} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth="7" />
                <circle cx="38" cy="38" r={R} fill="none" stroke={`url(#trail-ring-${tab})`} strokeWidth="7" strokeLinecap="round"
                  strokeDasharray={C} strokeDashoffset={C - (C * progressPercent) / 100} style={{ transition: 'stroke-dashoffset .6s ease' }} />
                <defs>
                  <linearGradient id={`trail-ring-${tab}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor={`hsl(${accent})`} /><stop offset="1" stopColor={`hsl(${accent2})`} />
                  </linearGradient>
                </defs>
              </svg>
              <span className="absolute inset-0 grid place-items-center font-display text-lg font-black tabular-nums">{Math.round(progressPercent)}%</span>
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: `hsl(${accent})` }}>
                {isPremiumTab ? t('trail.tabPremium', 'Trilha Buddy') : t('trail.tabClassic', 'Trilha clássica')}
              </p>
              <h2 className="font-display text-xl font-black leading-tight sm:text-2xl">{t('trail.title', 'Trilha de Conquistas')}</h2>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {completedCount}/{activeNodes.length} {t('trail.completedPlural', 'completas')}
                {!isPremiumTab && <> · <span className={`font-semibold ${rank.textColor}`}>{rank.emoji} {getRankDisplayName(rank, t)}</span></>}
              </p>
            </div>
            <button type="button" onClick={onClose} aria-label={t('common.close', 'Fechar')} className="grid h-9 w-9 shrink-0 place-items-center self-start rounded-full bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-2xl bg-background/60 px-2 py-2 ring-1 ring-foreground/10">
              <p className="flex items-center justify-center gap-1 font-display text-base font-black tabular-nums"><Coins className="h-4 w-4 text-accent" />{credits ?? '…'}</p>
              <p className="text-[11px] text-muted-foreground">{t('credits.label', 'Créditos')}</p>
            </div>
            <div className="rounded-2xl bg-background/60 px-2 py-2 ring-1 ring-foreground/10">
              <p className="flex items-center justify-center gap-1 font-display text-base font-black tabular-nums"><Gift className="h-4 w-4 text-secondary" />+{earned}</p>
              <p className="text-[11px] text-muted-foreground">{t('trail.earned', 'ganhos aqui')}</p>
            </div>
            <div className="rounded-2xl bg-background/60 px-2 py-2 ring-1 ring-foreground/10">
              <p className="truncate font-display text-base font-black">{nextRank ? `${nextRank.emoji}` : '🏆'}</p>
              <p className="truncate text-[11px] text-muted-foreground">{nextRank ? getRankDisplayName(nextRank, t) : t('trail.topRank', 'Nível máximo')}</p>
            </div>
          </div>

          <div className="mt-4 flex rounded-full bg-foreground/5 p-1">
            {(['classic', 'premium'] as const).map((k) => (
              <button key={k} type="button" onClick={() => { setTab(k); setSelectedId(null); }}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-semibold transition-all ${tab === k ? 'bg-background text-foreground shadow' : 'text-muted-foreground hover:text-foreground'}`}>
                {k === 'premium' ? <Crown className="h-4 w-4 text-accent" /> : <BookOpen className="h-4 w-4 text-primary" />}
                {k === 'premium' ? t('trail.tabPremium', 'Trilha Buddy') : t('trail.tabClassic', 'Trilha clássica')}
              </button>
            ))}
          </div>
        </DialogHeader>

        <div className="relative flex-1 overflow-y-auto overscroll-contain" style={{ background: `radial-gradient(120% 60% at 50% 0%, hsl(${accent} / 0.08), transparent 70%)` }}>
          {!user && (
            <div className="sticky top-3 z-20 mx-auto mt-3 w-[90%] max-w-sm rounded-2xl border border-primary/30 bg-background/95 p-3 text-center text-sm shadow-lg">
              <Info className="mr-1 inline h-4 w-4 text-primary" /> {t('trail.loginToSave', 'Faça login para salvar progresso!')}
            </div>
          )}

          {premiumBlocked && (
            <div className="sticky top-3 z-20 mx-auto mt-3 w-[92%] max-w-md rounded-3xl border border-accent/40 bg-background/95 p-4 text-center shadow-xl">
              <p className="flex items-center justify-center gap-1.5 font-display font-bold text-accent"><Sparkles className="h-4 w-4" />{t('trail.buddyOnly', 'Desafio exclusivo Buddy')}</p>
              <p className="mt-1 text-sm text-muted-foreground">{t('trail.buddyOnlyHint', 'Assine o Plano Buddy para desbloquear os desafios premium da trilha.')}</p>
              <Button size="sm" className="mt-3 rounded-full bg-gradient-to-r from-accent to-buddy font-bold text-background" onClick={() => { onClose(); navigate('/pro'); }}>
                <Crown className="mr-1.5 h-4 w-4" />{t('trail.unlockPremium', 'Desbloquear trilha Buddy')}
              </Button>
            </div>
          )}

          {nextNode && user && (
            <button type="button" onClick={() => handleNodeClick(nextNode)}
              className="mx-auto mt-4 flex w-[92%] max-w-md items-center gap-3 rounded-2xl border p-3 text-left transition-colors hover:bg-foreground/5"
              style={{ borderColor: `hsl(${accent} / 0.35)` }}>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: `linear-gradient(135deg, hsl(${accent}), hsl(${accent2}))` }}><Target className="h-5 w-5" /></span>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{t('trail.nextGoal', 'Próximo objetivo')}</span>
                <span className="block truncate font-semibold">{getNodeText(nextNode).title}</span>
              </span>
              <span className="shrink-0 rounded-full bg-accent/15 px-2.5 py-1 text-xs font-bold text-accent">+{nextNode.creditReward}</span>
            </button>
          )}

          <div className="relative mx-auto" style={{ width: COL, height: mapH }}>
            <svg className="pointer-events-none absolute inset-0" width={COL} height={mapH} aria-hidden>
              <path d={pathD} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth="14" strokeLinecap="round" />
              <path d={pathD} fill="none" stroke="hsl(var(--foreground) / 0.18)" strokeWidth="2" strokeDasharray="2 10" strokeLinecap="round" />
              {lastDoneIdx >= 1 && <path d={doneD} fill="none" stroke={`url(#trail-path-${tab})`} strokeWidth="14" strokeLinecap="round" />}
              <defs>
                <linearGradient id={`trail-path-${tab}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0" stopColor={`hsl(${accent})`} /><stop offset="1" stopColor={`hsl(${accent2})`} />
                </linearGradient>
              </defs>
            </svg>

            {activeNodes.map((node, index) => {
              const Icon = availableIcons[node.iconName] || availableIcons.BookOpen;
              const isCompleted = completedSet.has(node.id);
              const isLocked = isNodeLocked(node);
              const isNext = nextNode?.id === node.id;
              const isSelected = selectedId === node.id;
              const { x, y } = pos(index);
              const labelLeft = x > COL / 2;
              const nodeRank = !node.buddyOnly ? getRankForAchievements(index + 1) : null;
              const prevRank = !node.buddyOnly && index > 0 ? getRankForAchievements(index) : null;
              const newRank = nodeRank && (!prevRank || nodeRank.key !== prevRank.key || nodeRank.subTier !== prevRank.subTier);
              const size = node.type === 'boss' || node.type === 'legendary' ? 68 : 58;

              return (
                <div key={node.id} className="absolute" style={{ left: x, top: y }}>
                  {newRank && index > 0 && (
                    <span className={`absolute -top-[62px] left-1/2 flex -translate-x-1/2 items-center gap-1 whitespace-nowrap rounded-full border border-foreground/10 bg-background px-2.5 py-0.5 text-[11px] font-bold ${nodeRank!.textColor}`}>
                      <Flag className="h-3 w-3" /> {nodeRank!.emoji} {getRankDisplayName(nodeRank!, t)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => handleNodeClick(node)}
                    aria-label={getNodeText(node).title}
                    className="trail-node relative grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full transition-transform duration-150 active:scale-95"
                    style={{
                      width: size, height: size,
                      background: isCompleted
                        ? `linear-gradient(140deg, hsl(${accent}), hsl(${accent2}))`
                        : isLocked ? 'hsl(var(--muted))' : 'hsl(var(--card))',
                      boxShadow: isCompleted
                        ? `0 6px 0 hsl(${accent} / 0.45), 0 12px 24px -10px hsl(${accent} / 0.8)`
                        : isLocked ? '0 5px 0 hsl(var(--foreground) / 0.12)'
                        : `inset 0 0 0 3px hsl(${accent}), 0 6px 0 hsl(${accent} / 0.35)`,
                      outline: isSelected ? `3px solid hsl(${accent2})` : undefined, outlineOffset: 4,
                    }}
                  >
                    {isNext && <span className="trail-pulse absolute inset-0 rounded-full" style={{ boxShadow: `0 0 0 0 hsl(${accent} / 0.6)` }} />}
                    {isCompleted ? <Check className="h-7 w-7 text-white" strokeWidth={3} />
                      : isLocked ? <Lock className="h-5 w-5 text-muted-foreground" />
                      : <Icon className="h-6 w-6" style={{ color: `hsl(${accent})` }} />}
                    {node.buddyOnly && !isCompleted && (
                      <span className="absolute -right-1 -top-1 grid h-5 w-5 place-items-center rounded-full bg-accent text-background ring-2 ring-background"><Crown className="h-3 w-3" /></span>
                    )}
                  </button>
                  <span className={`absolute top-0 w-[112px] -translate-y-1/2 text-[12px] font-semibold leading-tight ${labelLeft ? 'right-[42px] text-right' : 'left-[42px]'} ${isLocked && !isCompleted ? 'text-muted-foreground' : 'text-foreground'}`}>
                    {getNodeText(node).title}
                    {isNext && <span className="mt-0.5 block text-[11px] font-bold" style={{ color: `hsl(${accent})` }}>{t('trail.youAreHere', 'Você está aqui')}</span>}
                  </span>
                </div>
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
                      {completedSet.has(selectedNode.id) ? `✓ ${t('trail.completed', 'Concluído')}` : isNodeLocked(selectedNode) ? t('trail.locked', 'Bloqueado') : t('trail.inProgress', 'Em andamento')}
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