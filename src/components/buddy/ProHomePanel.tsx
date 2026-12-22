import { ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { Crown, Layers, FileText, ListChecks, Network, CalendarDays, Timer, Library, Zap, Gift } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useSubscription } from '@/hooks/useSubscription';
import { useAuth } from '@/hooks/useAuth';

const TOOLS = [
  { id: 'flashcards', icon: Layers },
  { id: 'summary', icon: FileText },
  { id: 'quiz', icon: ListChecks },
  { id: 'map', icon: Network },
  { id: 'review', icon: CalendarDays },
] as const;

export const ProHomePanel = ({ fallback }: { fallback: ReactNode }) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { isBuddy, subscriptionEnd } = useSubscription();
  const [topic, setTopic] = useState('');
  const [savedCount, setSavedCount] = useState(0);

  useEffect(() => {
    if (!user) return;
    try { setSavedCount(JSON.parse(localStorage.getItem(`buddy-materials:${user.id}`) || '[]').length); } catch { setSavedCount(0); }
  }, [user]);

  if (!isBuddy) return <>{fallback}</>;

  const go = (tool: string) => {
    const q = new URLSearchParams({ tool });
    if (topic.trim()) q.set('topic', topic.trim().slice(0, 120));
    navigate(`/buddy?${q.toString()}#tools`);
  };
  const renew = subscriptionEnd ? new Date(subscriptionEnd).toLocaleDateString(i18n.language) : null;

  return (
    <section aria-labelledby="pro-home" className="mx-auto w-full max-w-5xl rounded-3xl border border-border bg-card p-5 sm:p-6">
      <div className="grid gap-6 md:grid-cols-[minmax(0,15rem)_minmax(0,1fr)] md:gap-8">
        <div>
          <h2 id="pro-home" className="flex items-center gap-2 font-display text-lg font-bold text-foreground">
            <Crown className="h-5 w-5 shrink-0 text-primary" />{t('buddy.home.title')}
          </h2>
          {renew && <p className="mt-1 text-sm text-muted-foreground">{t('buddy.home.renews', { date: renew })}</p>}
          <ul className="mt-4 space-y-2.5">
            {[
              { icon: Zap, label: t('buddy.home.perkSpeed') },
              { icon: Gift, label: t('buddy.home.perkCredits') },
              { icon: Library, label: t('buddy.home.perkLibrary', { count: savedCount }) },
            ].map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-2.5 text-sm text-muted-foreground"><Icon className="h-4 w-4 shrink-0" />{label}</li>
            ))}
          </ul>
        </div>

        <div className="border-t border-border pt-5 md:border-l md:border-t-0 md:pl-8 md:pt-0">
          <label htmlFor="pro-home-topic" className="mb-2 block text-sm font-semibold text-foreground">{t('buddy.home.quickTitle')}</label>
          <Input id="pro-home-topic" value={topic} onChange={(e) => setTopic(e.target.value)} maxLength={120} placeholder={t('buddy.home.placeholder')} className="h-11 rounded-xl" />
          <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {[...TOOLS.map(({ id, icon }) => ({ id, icon, open: () => go(id) })), { id: 'focus', icon: Timer, open: () => navigate('/buddy#tools') }].map(({ id, icon: Icon, open }) => (
              <button key={id} type="button" onClick={open} className="flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 py-2 text-left text-sm font-semibold text-foreground transition-colors hover:border-primary hover:bg-primary/5 active:scale-[0.96]">
                <Icon className="h-4 w-4 shrink-0 text-primary" /><span className="min-w-0">{t(`buddy.home.tool_${id}`)}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
