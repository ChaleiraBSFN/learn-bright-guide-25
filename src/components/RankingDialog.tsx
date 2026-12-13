import { useState, useEffect, useMemo, type CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Trophy, Crown, TrendingUp, X, Medal, Map as MapIcon, Check, Egg } from 'lucide-react';
import { BuddyRanking } from '@/components/buddys/BuddyRanking';
import { tx } from '@/i18n/tx';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { loadUserCompletedAchievements } from '@/hooks/useAchievements';
import { ALL_RANK_TIERS, getRankForAchievements, getNextRank, getRankDisplayName, RankTier } from '@/lib/ranks';


interface RankingUser {
  userId: string;
  name: string;
  score: number;
  rank: RankTier;
}

interface RankingDialogProps {
  open: boolean;
  onClose: () => void;
}

export const RankingDialog = ({ open, onClose }: RankingDialogProps) => {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [ranking, setRanking] = useState<RankingUser[]>([]);
  const [myAchievements, setMyAchievements] = useState(0);

  const loadMyProgress = async () => {
    if (!user) {
      setMyAchievements(0);
      return;
    }
    try {
      const ids = await loadUserCompletedAchievements(user.id);
      setMyAchievements(ids.length);
    } catch { /* ignore */ }
  };

  const loadRanking = async (showLoader = true) => {
    if (showLoader) setLoading(true);
    try {
      const { data: rankingRows, error } = await (supabase.rpc as any)('get_public_ranking', { _limit: 100 });
      if (error) throw error;
      const rows: any[] = Array.isArray(rankingRows) ? rankingRows : [];
      const userIds = rows.map((r: any) => r.user_id);
      let profiles: any[] = [];
      if (userIds.length > 0) {
        // Só o nome público — nunca o e-mail de outros alunos.
        const { data: profs } = await (supabase.from as any)('profiles').select('user_id, display_name').in('user_id', userIds);
        if (profs) profiles = profs;
      }
      const sorted = rows
        .map((row: any) => {
          const profile = profiles.find((p: any) => p.user_id === row.user_id);
          const name = profile?.display_name || row.display_name || t('ranking.anonymousStudent', 'Estudante');
          const score = Number(row.achievement_count) || 0;
          return { userId: row.user_id, name, score, rank: getRankForAchievements(score) };
        })
        .sort((a, b) => b.score - a.score)
        .slice(0, 100);
      setRanking(sorted);
    } catch (err) {
      console.error('Failed to load ranking', err);
      setRanking([]);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (!open) return;
    let timer: number | undefined;
    // Atualização em tempo real agrupada (evita recarregar a cada conquista de qualquer aluno).
    const refreshRanking = () => {
      if (timer) return;
      timer = window.setTimeout(() => { timer = undefined; loadMyProgress(); loadRanking(false); }, 3000);
    };
    loadMyProgress();
    loadRanking();
    const channel = supabase
      .channel('ranking-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'user_achievements' }, refreshRanking)
      .subscribe();
    window.addEventListener('achievement_unlocked', refreshRanking);
    window.addEventListener('achievements_updated', refreshRanking);
    return () => {
      if (timer) clearTimeout(timer);
      supabase.removeChannel(channel);
      window.removeEventListener('achievement_unlocked', refreshRanking);
      window.removeEventListener('achievements_updated', refreshRanking);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user]);

  const [tab, setTab] = useState<'podium' | 'buddys' | 'me' | 'map'>('podium');
  const myRank = useMemo(() => getRankForAchievements(myAchievements), [myAchievements]);
  const nextRank = useMemo(() => getNextRank(myRank), [myRank]);
  const progressToNext = useMemo(() => {
    if (!nextRank) return 100;
    const rangeSize = nextRank.minAchievements - myRank.minAchievements;
    if (rangeSize <= 0) return 100;
    return Math.min(100, ((myAchievements - myRank.minAchievements) / rangeSize) * 100);
  }, [myAchievements, myRank, nextRank]);
  const myPosition = useMemo(() => (user ? ranking.findIndex((u) => u.userId === user.id) : -1), [ranking, user]);
  const top3 = ranking.slice(0, 3);
  const podiumOrder = [top3[1], top3[0], top3[2]];
  const PODIUM = [
    { h: 'h-20', tint: '220 14% 70%', label: '2º' },
    { h: 'h-28', tint: '45 93% 55%', label: '1º' },
    { h: 'h-16', tint: '25 75% 50%', label: '3º' },
  ];
  const initials = (n: string) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || '?';

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="flex h-[88vh] max-w-lg flex-col gap-0 overflow-hidden rounded-3xl border-foreground/10 bg-background p-0">
        <DialogHeader className="relative border-b border-foreground/10 px-5 pb-4 pt-5 text-left"
          style={{ background: 'linear-gradient(150deg, hsl(45 93% 55% / 0.2), hsl(262 83% 64% / 0.08) 60%, transparent)' }}>
          <div className="flex items-start gap-3">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-yellow-400 to-orange-500 text-white shadow-lg"><Trophy className="h-6 w-6" /></span>
            <div className="min-w-0 flex-1">
              <DialogTitle className="font-display text-2xl font-black leading-tight">
                {t('ranking.title', 'Ranking')}
              </DialogTitle>
              <DialogDescription className="text-sm text-muted-foreground">{t('ranking.description', 'Quem mais conquistou na trilha')}</DialogDescription>
            </div>
            <button type="button" onClick={onClose} aria-label={t('common.close', 'Fechar')} className="grid h-9 w-9 place-items-center rounded-full bg-foreground/5 text-muted-foreground hover:bg-foreground/10 hover:text-foreground"><X className="h-4 w-4" /></button>
          </div>
          {user && (
            <div className="mt-4 flex items-center gap-3 rounded-2xl bg-background/70 p-3 ring-1 ring-foreground/10">
              <span className="text-2xl">{myRank.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-bold ${myRank.textColor}`}>{getRankDisplayName(myRank, t)}</p>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-foreground/10">
                  <div className="h-full rounded-full bg-gradient-to-r from-yellow-400 to-orange-500" style={{ width: `${progressToNext}%` }} />
                </div>
              </div>
              <div className="text-right">
                <p className="font-display text-lg font-black tabular-nums">{myPosition >= 0 ? `#${myPosition + 1}` : '—'}</p>
                <p className="text-[11px] text-muted-foreground">{t('ranking.position', 'posição')}</p>
              </div>
            </div>
          )}
          <div className="mt-4 flex rounded-full bg-foreground/5 p-1">
            {([['podium', Medal, t('ranking.globalTop', 'Top global')], ['buddys', Egg, tx('Buddys')], ['me', TrendingUp, t('ranking.myRank', 'Meu nível')], ['map', MapIcon, t('ranking.rankMap', 'Níveis')]] as const).map(([k, Icon, label]) => (
              <button key={k} type="button" onClick={() => setTab(k)}
                className={`flex min-w-0 flex-1 items-center justify-center gap-1 rounded-full px-1 py-2 text-xs font-semibold transition-all sm:gap-1.5 sm:text-sm ${tab === k ? 'bg-background text-foreground shadow' : 'text-muted-foreground hover:text-foreground'}`}>
                <Icon className={`h-4 w-4 shrink-0 ${tab === k ? "" : "hidden"}`} /><span className="truncate">{label}</span>
              </button>
            ))}
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto overscroll-contain px-4 pb-6 pt-4">
          {tab === 'podium' && (
            loading ? (
              <div className="space-y-2">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-2xl bg-muted" />)}</div>
            ) : ranking.length === 0 ? (
              <div className="flex flex-col items-center gap-2 p-8 text-center">
                <Crown className="h-10 w-10 text-muted-foreground/40" />
                <p className="font-medium">{t('ranking.empty', 'Ninguém no ranking ainda')}</p>
                <p className="text-sm text-muted-foreground">{t('ranking.noSurrealHint', 'Complete desafios da trilha para aparecer aqui!')}</p>
              </div>
            ) : (
              <>
                <div className="mb-5 grid grid-cols-3 items-end gap-2">
                  {podiumOrder.map((u, i) => u ? (
                    <div key={u.userId} className="flex flex-col items-center gap-1.5 text-center">
                      <span className="relative grid h-14 w-14 place-items-center rounded-full font-display text-lg font-black text-white"
                        style={{ background: `linear-gradient(135deg, hsl(${PODIUM[i].tint}), hsl(${PODIUM[i].tint} / 0.6))`, boxShadow: `0 10px 24px -12px hsl(${PODIUM[i].tint})` }}>
                        {initials(u.name)}
                        {i === 1 && <Crown className="absolute -top-4 h-5 w-5 text-yellow-400" />}
                      </span>
                      <p className="w-full truncate text-sm font-semibold">{u.name}</p>
                      <p className="text-xs text-muted-foreground tabular-nums">{u.score} {t('ranking.pts', 'conquistas')}</p>
                      <div className={`w-full rounded-t-2xl ${PODIUM[i].h} grid place-items-center font-display text-xl font-black`}
                        style={{ background: `linear-gradient(180deg, hsl(${PODIUM[i].tint} / 0.35), hsl(${PODIUM[i].tint} / 0.08))` }}>
                        {PODIUM[i].label}
                      </div>
                    </div>
                  ) : <div key={i} />)}
                </div>
                <ol className="space-y-1.5">
                  {ranking.slice(3).map((u, idx) => {
                    const me = user?.id === u.userId;
                    return (
                      <li key={u.userId} className={`flex items-center gap-3 rounded-2xl px-3 py-2.5 ${me ? 'bg-primary/15 ring-1 ring-primary/40' : 'bg-card ring-1 ring-foreground/5'}`}>
                        <span className="w-7 text-center text-sm font-bold tabular-nums text-muted-foreground">{idx + 4}</span>
                        <span className="text-lg">{u.rank.emoji}</span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold">{u.name}{me && <span className="ml-1.5 text-xs text-primary">({t('ranking.you', 'você')})</span>}</p>
                          <p className={`text-[11px] ${u.rank.textColor}`}>{getRankDisplayName(u.rank, t)}</p>
                        </div>
                        <span className="font-display text-sm font-bold tabular-nums">{u.score}</span>
                      </li>
                    );
                  })}
                </ol>
              </>
            )
          )}

          {tab === 'buddys' && <BuddyRanking myId={user?.id ?? null} />}

          {tab === 'me' && (
            !user ? (
              <p className="p-8 text-center text-sm text-muted-foreground">{t('trail.loginToSave', 'Faça login para ver seu rank!')}</p>
            ) : (
              <div className="space-y-3">
                <div className="tint-card p-6 text-center" style={{ '--tint': '45 93% 55%' } as CSSProperties}>
                  <div className="text-5xl">{myRank.emoji}</div>
                  <p className={`mt-2 font-display text-2xl font-black ${myRank.textColor}`}>{getRankDisplayName(myRank, t)}</p>
                  <p className="text-sm text-muted-foreground">{myAchievements} {t('ranking.achievements', 'conquistas')}</p>
                </div>
                {nextRank ? (
                  <div className="solid-card space-y-2 p-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="flex items-center gap-1.5 text-muted-foreground"><TrendingUp className="h-4 w-4" />{t('ranking.nextRank', 'Próximo nível')}</span>
                      <span className={`font-semibold ${nextRank.textColor}`}>{nextRank.emoji} {getRankDisplayName(nextRank, t)}</span>
                    </div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-foreground/10"><div className="h-full rounded-full bg-gradient-to-r from-yellow-400 to-orange-500" style={{ width: `${progressToNext}%` }} /></div>
                    <p className="text-center text-xs text-muted-foreground">{nextRank.minAchievements - myAchievements} {t('ranking.achievementsLeft', 'conquistas restantes')}</p>
                  </div>
                ) : (
                  <p className="p-3 text-center font-semibold text-accent">👑 {t('ranking.maxRank', 'Você atingiu o rank máximo!')}</p>
                )}
              </div>
            )
          )}

          {tab === 'map' && (
            <ol className="relative space-y-2 border-l-2 border-dashed border-foreground/15 pl-5">
              {ALL_RANK_TIERS.map((tier) => {
                const isCurrent = tier === myRank;
                const isReached = myAchievements >= tier.minAchievements;
                return (
                  <li key={`${tier.key}-${tier.subTier}`} className={`relative flex items-center gap-3 rounded-2xl p-3 ${isCurrent ? 'bg-accent/15 ring-1 ring-accent/50' : isReached ? 'bg-card ring-1 ring-foreground/10' : 'bg-card/40 opacity-60'}`}>
                    <span className={`absolute -left-[31px] grid h-5 w-5 place-items-center rounded-full text-[10px] ${isReached ? 'bg-accent text-background' : 'bg-muted'}`}>{isReached ? <Check className="h-3 w-3" /> : ''}</span>
                    <span className="w-8 text-center text-xl">{tier.emoji}</span>
                    <div className="min-w-0 flex-1">
                      <p className={`text-sm font-bold ${isReached ? tier.textColor : 'text-muted-foreground'}`}>{getRankDisplayName(tier, t)}</p>
                      <p className="text-[11px] text-muted-foreground">{tier.minAchievements}+ {t('ranking.achievements', 'conquistas')}</p>
                    </div>
                    {isCurrent && <span className="rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-background">{t('ranking.youAreHere', 'Você está aqui')}</span>}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};