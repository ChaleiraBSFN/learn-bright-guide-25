import { useEffect, useMemo, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import i18n from '@/i18n';
import { motion, AnimatePresence } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Lock, Coins, Info, BookOpen, Check, Crown, Trophy, X, Gift, Target } from 'lucide-react';
import { TrailMap, type TrailMapRegion } from '@/components/trail/TrailMap';
import { plainText } from '@/lib/trailMap';
import { getRankForAchievements, getRankDisplayName, getNextRank } from '@/lib/ranks';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useSubscription } from '@/hooks/useSubscription';
import { useCredits } from '@/hooks/useCredits';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { tx } from '@/i18n/tx';
import { useAchievementData, availableIcons, TrailNodeDef, loadUserCompletedAchievements } from '@/hooks/useAchievements';

interface ProgressTrailProps {
  open: boolean;
  onClose: () => void;
}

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
    const translated = lang === 'pt-BR' || lang === 'pt' ? undefined : translatedNodes[lang]?.[node.id];
    return { title: plainText(translated?.title || node.title), objective: plainText(translated?.objective || node.objective || '') };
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

  // Regiões do mapa: na trilha clássica, uma por nível (Bronze, Prata…); na Buddy, etapas de 8.
  const regions = useMemo<TrailMapRegion[]>(() => {
    const out: TrailMapRegion[] = [];
    activeNodes.forEach((n, i) => {
      const step = Math.floor(i / 8) + 1;
      const nodeRank = getRankForAchievements(i + 1);
      const key = isPremiumTab ? `etapa-${step}` : nodeRank.key;
      const stop = {
        id: n.id,
        title: getNodeText(n).title,
        reward: n.creditReward,
        icon: availableIcons[n.iconName] || availableIcons.BookOpen,
        done: completedSet.has(n.id),
        locked: isNodeLocked(n),
      };
      const last = out[out.length - 1];
      if (last?.key === key) last.stops.push(stop);
      else out.push({ key, title: isPremiumTab ? `${t('trail.stage', 'Etapa')} ${step}` : t(nodeRank.name), stops: [stop] });
    });
    return out;
  }, [activeNodes, completedSet, getNodeText, isNodeLocked, isPremiumTab, t]);

  const goTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: id.startsWith('trail-stop') ? 'center' : 'start' });
  const selectStop = (id: number) => { const node = activeNodes.find((n) => n.id === id); if (node) handleNodeClick(node); };

  const tone = isPremiumTab ? 'var(--accent)' : 'var(--primary)';
  const RankIcon = isPremiumTab ? Crown : Trophy;
  const R = 30, C = 2 * Math.PI * R;

  return (
    <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
      <DialogContent className="flex max-h-[92dvh] w-[96vw] max-w-2xl flex-col gap-0 overflow-hidden rounded-3xl lg:h-[88dvh] lg:max-w-5xl xl:max-w-6xl min-[1800px]:max-w-7xl border-foreground/10 bg-background p-0 [&>button.absolute]:right-5 [&>button.absolute]:top-5 [&>button.absolute]:z-10">
        <div className="flex-1 overflow-y-auto overscroll-contain lg:grid lg:min-h-0 lg:grid-cols-[minmax(340px,400px)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
          <DialogHeader className="flex flex-col gap-4 space-y-0 px-5 pb-4 pt-5 text-left lg:min-h-0 lg:overflow-y-auto lg:border-r lg:border-foreground/10 lg:pb-6">
            <DialogTitle className="sr-only">{t('trail.title', 'Trilha de Conquistas')}</DialogTitle>
            <DialogDescription className="sr-only">{t('trail.description', 'Sua trilha de conquistas e progresso')}</DialogDescription>

            <div className="flex items-center gap-4 pr-10 lg:pr-0">
              <div className="relative h-[84px] w-[84px] shrink-0">
                <svg viewBox="0 0 76 76" className="h-full w-full -rotate-90">
                  <circle cx="38" cy="38" r={R} fill="none" stroke="hsl(var(--foreground) / 0.1)" strokeWidth="7" />
                  <circle cx="38" cy="38" r={R} fill="none" stroke={`hsl(${tone})`} strokeWidth="7" strokeLinecap="round"
                    strokeDasharray={C} strokeDashoffset={C - (C * progressPercent) / 100} style={{ transition: 'stroke-dashoffset .6s ease' }} />
                </svg>
                <span className="absolute inset-0 grid place-items-center"><RankIcon className="h-7 w-7" style={{ color: `hsl(${tone})` }} /></span>
              </div>
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-2xl font-black leading-tight sm:text-3xl">
                  {isPremiumTab ? t('trail.tabPremium', 'Trilha Buddy') : getRankDisplayName(rank, t)}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  <span className="font-bold text-foreground tabular-nums">{completedCount}</span>/{activeNodes.length} {t('trail.completedPlural', 'conquistas')} · {Math.round(progressPercent)}%
                </p>
                {!isPremiumTab && nextRank && (
                  <p className="mt-0.5 text-xs text-muted-foreground">{t('trail.nextLevel', 'Próximo nível')}: {getRankDisplayName(nextRank, t)}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2.5">
                <Coins className="h-5 w-5 text-muted-foreground" />
                <div><p className="font-display text-lg font-black leading-none tabular-nums">{credits ?? '…'}</p><p className="text-[11px] text-muted-foreground">{t('credits.label', 'Créditos')}</p></div>
              </div>
              <div className="flex items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2.5">
                <Gift className="h-5 w-5 text-muted-foreground" />
                <div><p className="font-display text-lg font-black leading-none tabular-nums">+{earned}</p><p className="text-[11px] text-muted-foreground">{t('trail.earned', 'ganhos na trilha')}</p></div>
              </div>
            </div>

            <div className="flex rounded-full bg-foreground/5 p-1">
              {(['classic', 'premium'] as const).map((k) => (
                <button key={k} type="button" onClick={() => { setTab(k); setSelectedId(null); }}
                  className={`flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-semibold transition-all ${tab === k ? 'bg-background text-foreground shadow' : 'text-muted-foreground hover:text-foreground'}`}>
                  {k === 'premium' ? <Crown className="h-4 w-4" /> : <BookOpen className="h-4 w-4" />}
                  {k === 'premium' ? t('trail.tabPremium', 'Trilha Buddy') : t('trail.tabClassic', 'Trilha clássica')}
                </button>
              ))}
            </div>
            <nav aria-label={tx('Capítulos')} className="hidden space-y-0.5 lg:block">
              <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">{tx('Capítulos')}</p>
              {regions.map((region) => {
                const done = region.stops.filter((s) => s.done).length;
                const complete = done === region.stops.length;
                const future = !complete && region.stops.every((s) => s.locked);
                return (
                  <button key={region.key} type="button" onClick={() => goTo(`trail-region-${region.key}`)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition-colors hover:bg-foreground/5">
                    <span className="grid h-5 w-5 shrink-0 place-items-center">
                      {complete ? <Check className="h-4 w-4" style={{ color: `hsl(${tone})` }} strokeWidth={3} /> : future ? <Lock className="h-3.5 w-3.5 text-muted-foreground" /> : <span className="h-2.5 w-2.5 rounded-full" style={{ background: `hsl(${tone})` }} />}
                    </span>
                    <span className={`min-w-0 flex-1 truncate text-sm font-semibold ${future ? 'text-muted-foreground' : ''}`}>{region.title}</span>
                    <span className="h-1 w-14 shrink-0 overflow-hidden rounded-full bg-foreground/10"><span className="block h-full rounded-full" style={{ width: `${(done / region.stops.length) * 100}%`, background: `hsl(${tone})` }} /></span>
                    <span className="w-9 shrink-0 text-right text-xs tabular-nums text-muted-foreground">{done}/{region.stops.length}</span>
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
              <div className="rounded-2xl border border-border bg-card p-5 text-center">
                <p className="flex items-center justify-center gap-1.5 font-display text-lg font-bold"><Crown className="h-5 w-5 text-accent" />{t('trail.buddyOnly', 'Desafios exclusivos Buddy')}</p>
                <p className="mt-1 text-sm text-muted-foreground">{t('trail.buddyOnlyHint', 'Assine o Plano Buddy para desbloquear os desafios premium da trilha.')}</p>
                <Button className="pro-cta mt-3 rounded-full font-bold" onClick={() => { onClose(); navigate('/pro'); }}>
                  <Crown className="mr-1.5 h-4 w-4" />{t('trail.unlockPremium', 'Desbloquear trilha Buddy')}
                </Button>
              </div>
            )}

            {nextNode && (
              <button type="button" onClick={() => { setSelectedId(nextNode.id); goTo(`trail-stop-${nextNode.id}`); }}
                className="flex w-full items-center gap-4 rounded-2xl border border-border bg-card p-4 text-left transition-colors hover:border-foreground/30">
                <Target className="h-6 w-6 shrink-0" style={{ color: `hsl(${tone})` }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs font-semibold text-muted-foreground">{t('trail.nextGoal', 'Seu próximo objetivo')}</span>
                  <span className="block font-display text-lg font-bold leading-tight">{getNodeText(nextNode).title}</span>
                  <span className="mt-0.5 line-clamp-2 block text-sm text-muted-foreground">{getNodeText(nextNode).objective || t('trail.defaultObjective', 'Continue usando o app para desbloquear essa conquista.')}</span>
                </span>
                <span className="shrink-0 text-sm font-bold tabular-nums text-muted-foreground">+{nextNode.creditReward}</span>
              </button>
            )}

            <TrailMap key={tab} regions={regions} currentId={nextNode?.id ?? null} selectedId={selectedId} onSelect={selectStop} premium={isPremiumTab} />
          </div>
        </div>

        <AnimatePresence>
          {selectedNode && (
            <motion.div initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 40, opacity: 0 }} transition={{ duration: 0.18 }}
              className="border-t border-foreground/10 bg-card px-5 py-4">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-border" style={{ color: `hsl(${tone})` }}>
                  {(() => { const I = availableIcons[selectedNode.iconName] || availableIcons.BookOpen; return <I className="h-5 w-5" />; })()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-display font-bold">{getNodeText(selectedNode).title}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{getNodeText(selectedNode).objective || t('trail.defaultObjective', 'Continue usando o app para desbloquear essa conquista.')}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <Badge variant="outline" className="gap-1 rounded-full"><Gift className="h-3 w-3" /> +{selectedNode.creditReward} {t('credits.label', 'créditos')}</Badge>
                    <Badge variant="outline" className="rounded-full">
                      {completedSet.has(selectedNode.id) ? t('trail.completed', 'Concluído') : isNodeLocked(selectedNode) ? t('trail.lockedHint', 'Conclua as anteriores primeiro') : t('trail.inProgress', 'Em andamento')}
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