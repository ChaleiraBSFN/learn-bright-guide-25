import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { ArrowLeft, Crown, Loader2, Zap, Coins, Trophy, Palette, BellOff, RefreshCw, Clock, Check, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { tx } from '@/i18n/tx';
import { portalFailure } from '@/lib/portalError';
import { SEO } from '@/components/SEO';
import { BuddyTools } from '@/components/buddy/BuddyTools';
import { useAuth } from '@/hooks/useAuth';
import { useAdmin } from '@/hooks/useAdmin';
import { Switch } from '@/components/ui/switch';
import { useSubscription } from '@/hooks/useSubscription';
import { formatPlanPrice } from '@/lib/currency';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { useFeature } from "@/hooks/useFeature";

const Buddy = () => {
  const { t, i18n } = useTranslation();
  const subscriptionFeature = useFeature("subscription");
  const { user } = useAuth();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [params] = useSearchParams();
  const {
    isBuddy,
    loading,
    subscriptionEnd,
    cancelAtPeriodEnd,
    refresh,
    startCheckout,
    prefetchCheckout,
    getCheckoutUrlSync,
    openPortal,
    testMode,
  } = useSubscription();

  const [busy, setBusy] = useState(false);
  const [stats, setStats] = useState<{ total: number; studies: number; exercises: number; plans: number } | null>(null);
  const { isAdmin } = useAdmin();
  const [testBuddy, setTestBuddy] = useState(false);
  const [testBusy, setTestBusy] = useState(false);
  const justPaid = params.get('checkout') === 'success';
  const [paymentPending, setPaymentPending] = useState(justPaid);

  useEffect(() => {
    if (!isBuddy) prefetchCheckout();
  }, [isBuddy, prefetchCheckout]);


  useEffect(() => {
    if (!user || !isAdmin) return;
    const load = async () => {
      const { data } = await supabase.rpc('has_test_buddy', { _user_id: user.id });
      setTestBuddy(data === true);
    };
    void load();
  }, [user, isAdmin]);

  const handleTestBuddy = async (enable: boolean) => {
    setTestBusy(true);
    const { data, error } = await supabase.rpc('admin_set_test_buddy', { _enable: enable });
    setTestBusy(false);
    if (error) {
      toast({ title: t('buddy.testError', 'Não foi possível alterar o modo de teste'), variant: 'destructive' });
      return;
    }
    setTestBuddy(data === true);
    await refresh();
    toast({
      title: data === true
        ? t('buddy.testOn', 'Premium de teste ativado')
        : t('buddy.testOff', 'Premium de teste desativado'),
    });
  };

  useEffect(() => {
    if (params.get('checkout') !== 'success') return;
    toast({
      title: t('buddy.welcomeTitle', 'Bem-vindo ao Buddy!'),
      description: t('buddy.welcomeDesc', 'Sua assinatura está sendo confirmada.'),
    });
    // O Stripe pode levar alguns segundos para refletir a assinatura ativa:
    // repetimos a verificação até confirmar.
    let tries = 0;
    void refresh();
    const id = window.setInterval(() => {
      tries += 1;
      void refresh();
      if (tries >= 6) window.clearInterval(id);
    }, 4000);
    return () => window.clearInterval(id);
  }, [params, refresh, t, toast]);

  // Ao voltar para a aba (após pagar em outra janela), revalida a assinatura.
  useEffect(() => {
    const onFocus = () => {
      if (document.visibilityState === 'visible') void refresh();
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
    };
  }, [refresh]);

  // Esconde o aviso de verificação assim que a assinatura for confirmada.
  useEffect(() => {
    if (isBuddy && paymentPending) setPaymentPending(false);
  }, [isBuddy, paymentPending]);

  useEffect(() => {
    if (!user || !isBuddy) return;
    const load = async () => {
      const { data } = await supabase.from('user_history').select('type').eq('user_id', user.id);
      if (!data) return;
      setStats({
        total: data.length,
        studies: data.filter((r) => r.type === 'study').length,
        exercises: data.filter((r) => r.type === 'exercise').length,
        plans: data.filter((r) => r.type === 'plan').length,
      });
    };
    void load();
  }, [user, isBuddy]);

  const handleSubscribe = async () => {
    // Seção "subscription" desligada no painel: mostra o aviso em vez de abrir o pagamento.
    if (!subscriptionFeature.on) return subscriptionFeature.guard(() => {})();
    if (!user) {
      navigate('/auth');
      return;
    }
    // URL já pré-carregada: abre na hora, sem espera.
    const cached = getCheckoutUrlSync();
    if (cached) {
      window.open(cached, '_blank');
      return;
    }
    // Abre a aba imediatamente (no gesto do clique) para não ser bloqueada pelo
    // navegador, e só depois aponta para o checkout quando a URL chegar.
    const tab = window.open('', '_blank');
    setBusy(true);
    const url = await startCheckout();
    setBusy(false);
    if (!url) {
      tab?.close();
      toast({
        title: t('buddy.checkoutError', 'Não foi possível abrir o pagamento'),
        description: t('buddy.checkoutErrorHint', 'Tente novamente em instantes.'),
        variant: 'destructive',
      });
      return;
    }
    if (tab && !tab.closed) tab.location.href = url;
    else window.open(url, '_blank');
  };


  const handlePortal = async () => {
    // Pro de teste: não há assinatura no Stripe, então nem chama o servidor.
    let code: string | undefined;
    if (!(testMode || testBuddy)) {
      setBusy(true);
      const res = await openPortal();
      setBusy(false);
      if (res.url) {
        window.open(res.url, '_blank');
        return;
      }
      code = res.code;
    }
    const reason = portalFailure({ testMode: testMode || testBuddy, code });
    const description = {
      test_mode: tx('Este Pro é do modo de teste do admin e não tem cobrança no Stripe. Para encerrar, desligue o modo de teste no fim desta página.'),
      no_customer: tx('Não encontramos uma assinatura paga nesta conta. Se você assinou com outro e-mail, entre com ele ou fale com o suporte.'),
      email_not_verified: tx('Confirme seu e-mail pelo link que enviamos para gerenciar a assinatura.'),
      generic: tx('Tente de novo em alguns instantes.'),
    }[reason];
    toast({
      title: t('buddy.portalError', 'Não foi possível abrir o gerenciamento'),
      description,
      variant: reason === 'test_mode' ? 'default' : 'destructive',
    });
  };

  // Benefícios do plano (texto do catálogo; quem libera é a assinatura no servidor).
  const planBenefits = [
    { icon: Zap, title: t('buddy.b1Title', 'Geração prioritária'), desc: t('buddy.b1Desc', 'Seus estudos entram na frente da fila.') },
    { icon: Coins, title: t('buddy.b2Title', '30 créditos por mês'), desc: t('buddy.b2Desc', 'Recarregados automaticamente a cada ciclo.') },
    { icon: BellOff, title: t('buddy.b6Title', 'Sem anúncios'), desc: t('buddy.b6Desc', 'Estude sem interrupções.') },
    { icon: Trophy, title: t('buddy.b3Title', '40 desafios exclusivos'), desc: t('buddy.b3Desc', 'Trilha Buddy completa com 40 conquistas premium só para assinantes.') },
    { icon: Palette, title: t('buddy.b4Title', 'Personalização avançada'), desc: t('buddy.b4Desc', 'Paletas e temas extras nas suas páginas.') },
  ];
  const studioBenefits = [
    t('buddy.pro.mission'),
    'benefitMap', 'benefitReview', 'benefitCards', 'benefitQuiz', 'benefitSettings', 'benefitLibrary', 'benefitExport', 'benefitFocus',
  ].map((k, i) => (i === 0 ? k : t(`buddy.pro.${k}`)));
  const price = t('plans.buddyPrice', '{{price}}/mês', { price: formatPlanPrice(i18n.language) });

  const included = (
    <section aria-labelledby="buddy-included" className="space-y-4">
      <h2 id="buddy-included" className="font-display text-xl font-bold">{tx('O que está incluído')}</h2>
      <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
        <div>
          <p className="mb-2 text-sm font-semibold text-muted-foreground">{tx('No seu plano')}</p>
          <ul className="divide-y divide-border">
            {planBenefits.map(({ icon: Icon, title, desc }) => (
              <li key={title} className="flex items-start gap-3 py-3">
                <Icon className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                <div>
                  <p className="text-sm font-semibold text-foreground">{title}</p>
                  <p className="text-sm text-muted-foreground">{desc}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <p className="mb-2 text-sm font-semibold text-muted-foreground">{tx('No Estúdio Pro')}</p>
          <ul className="divide-y divide-border">
            {studioBenefits.map((label) => (
              <li key={label} className="flex items-start gap-3 py-2.5">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
                <span className="text-sm text-foreground">{label}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );

  return (
    <div className="min-h-screen bg-background">
      {subscriptionFeature.dialog}
      <SEO
        path="/buddy"
        title={t('buddy.seoTitle', 'Plano Buddy — Learn Buddy Premium')}

        description={t(
          'buddy.seoDesc',
          'Assine o plano Buddy do Learn Buddy: geração prioritária, créditos mensais, flashcards, resumos, quizzes e experiência sem anúncios.',
        )}
      />

      <header className="border-b border-border bg-card/60">
        <div className="container mx-auto flex items-center gap-3 px-4 py-4">
          <Button variant="ghost" size="icon" onClick={() => navigate('/')} aria-label={t('common.back', 'Voltar')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <Crown className="h-5 w-5 text-accent" />
            <h1 className="text-lg font-bold text-foreground">{t('buddy.title', 'Plano Buddy')}</h1>
          </div>
        </div>
      </header>

      <main className="container mx-auto max-w-5xl space-y-10 px-4 py-6 sm:py-8">
        {paymentPending && !isBuddy && (
          <Alert className="border-2 border-accent bg-accent/10">
            <Clock className="h-4 w-4 text-accent" />
            <AlertTitle>{t('buddy.paymentPendingTitle', 'Pagamento confirmado!')}</AlertTitle>
            <AlertDescription className="flex flex-col gap-3">
              <span>
                {t(
                  'buddy.paymentPendingDesc',
                  'Estamos verificando sua assinatura com o Stripe. Aguarde alguns segundos ou recarregue a página para ativar o plano Buddy.',
                )}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="w-fit gap-2"
                onClick={() => window.location.reload()}
              >
                <RefreshCw className="h-4 w-4" />
                {t('buddy.paymentPendingReload', 'Recarregar página')}
              </Button>
            </AlertDescription>
          </Alert>
        )}

        {isBuddy ? (
          <>
            {/* Status da assinatura + ritmo de estudo, numa faixa só */}
            <section aria-label={t('buddy.title', 'Plano Buddy')} className="rounded-2xl border border-accent/40 bg-card/60">
              <div className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent">
                    <Crown className="h-5 w-5" aria-hidden />
                  </span>
                  <div>
                    <p className="font-display text-lg font-bold text-foreground">{t('buddy.activeTitle', 'Você é Buddy 🎉')}</p>
                    <p className="text-sm text-muted-foreground">
                      {subscriptionEnd
                        ? t('buddy.renewsOn', 'Renova em {{date}}', { date: new Date(subscriptionEnd).toLocaleDateString() })
                        : t('buddy.activeDesc', 'Assinatura ativa.')}
                      {' · '}{price}
                    </p>
                    {cancelAtPeriodEnd && (
                      <p className="text-sm text-muted-foreground">
                        {t('buddy.cancelScheduled', 'Sua assinatura será encerrada no fim do período atual.')}
                      </p>
                    )}
                    {(testMode || testBuddy) && (
                      <p className="text-sm text-muted-foreground">{tx('Pro de teste do admin, sem cobrança.')}</p>
                    )}
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button onClick={handlePortal} disabled={busy} variant="outline" className="flex-1 sm:flex-none">
                    {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {t('buddy.manage', 'Gerenciar assinatura')}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => void refresh()}
                    disabled={loading}
                    aria-label={t('buddy.refresh', 'Atualizar status')}
                    title={t('buddy.refresh', 'Atualizar status')}
                  >
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  </Button>
                </div>
              </div>
              <dl className="grid grid-cols-2 border-t border-border sm:grid-cols-4">
                {[
                  { label: t('buddy.statTotal', 'Total'), value: stats?.total ?? 0 },
                  { label: t('buddy.statStudies', 'Estudos'), value: stats?.studies ?? 0 },
                  { label: t('buddy.statExercises', 'Exercícios'), value: stats?.exercises ?? 0 },
                  { label: t('buddy.statPlans', 'Planos'), value: stats?.plans ?? 0 },
                ].map((s, i) => (
                  <div key={s.label} className={`px-4 py-3 sm:px-5 ${i % 2 ? 'border-l border-border' : ''} ${i === 2 ? 'sm:border-l' : ''} ${i >= 2 ? 'border-t border-border sm:border-t-0' : ''}`}>
                    <dt className="text-xs text-muted-foreground">{s.label}</dt>
                    <dd className="text-xl font-bold tabular-nums text-foreground">{s.value}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <div id="tools" className="scroll-mt-24"><BuddyTools /></div>

            {included}

            <Link to="/settings" className="inline-block text-sm text-primary hover:underline">
              {t('buddy.customizeLink', 'Personalizar cores do app')}
            </Link>
          </>
        ) : (
          <>
            {/* Oferta: preço e assinatura primeiro */}
            <section className="rounded-2xl border border-accent/40 bg-card/60 p-5 sm:p-8">
              <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                <div className="max-w-xl space-y-2">
                  <p className="flex items-center gap-2 text-sm font-semibold text-accent">
                    <Crown className="h-4 w-4" aria-hidden />{t('buddy.title', 'Plano Buddy')}
                  </p>
                  <h2 className="font-display text-3xl font-black text-foreground sm:text-4xl">{t('buddy.ctaTitle', 'Turbine seus estudos')}</h2>
                  <p className="text-muted-foreground">{t('buddy.pro.benefitsDesc')}</p>
                </div>
                <div className="flex flex-col gap-2 md:items-end">
                  <p className="font-display text-3xl font-black text-foreground">{price}</p>
                  <p className="text-sm text-muted-foreground">{t('buddy.ctaDesc', 'Cancele quando quiser, direto no portal do Stripe.')}</p>
                </div>
              </div>
              <div className="mt-6 flex flex-col gap-2 sm:flex-row">
                <Button onClick={handleSubscribe} disabled={busy || loading} size="lg" className="flex-1 sm:flex-none sm:px-8">
                  {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {t('buddy.subscribe', 'Assinar por apenas {{price}}', { price: formatPlanPrice(i18n.language) })}
                </Button>
                <Button variant="ghost" size="lg" onClick={() => void refresh()} disabled={loading}>
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : t('buddy.refresh', 'Atualizar status')}
                </Button>
              </div>
            </section>

            {included}

            <section className="rounded-2xl border border-dashed border-accent/50 p-6 text-center">
              <Lock className="mx-auto mb-2 h-5 w-5 text-accent" aria-hidden />
              <p className="font-semibold text-foreground">{t('buddy.toolsTitle', 'Ferramentas de estudo Buddy')}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                {t('buddy.locked', 'Assine o plano Buddy para liberar as ferramentas premium.')}
              </p>
            </section>
          </>
        )}

        {isAdmin && (
          <section className="flex items-center justify-between gap-4 rounded-2xl border border-border p-4">
            <div>
              <p className="text-sm font-semibold text-foreground">{t('buddy.testTitle', 'Modo de teste (somente CEO/admin)')}</p>
              <p className="text-sm text-muted-foreground">
                {testBuddy
                  ? t('buddy.testActive', 'Premium de teste ativo nesta conta.')
                  : t('buddy.testDesc', 'Ative o Premium na sua conta por 30 dias, sem pagamento, para testar tudo.')}
              </p>
            </div>
            <Switch
              checked={testBuddy}
              disabled={testBusy}
              onCheckedChange={(v) => void handleTestBuddy(v)}
              aria-label={t('buddy.testTitle', 'Modo de teste (somente CEO/admin)')}
            />
          </section>
        )}
      </main>
    </div>
  );
};

export default Buddy;
