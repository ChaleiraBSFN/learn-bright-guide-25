import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Mail, Loader2, CheckCircle, AlertTriangle, KeyRound, Lock, Eye, EyeOff } from 'lucide-react';
import { LanguageSelector } from '@/components/LanguageSelector';
import { SEO } from '@/components/SEO';
import { tx } from '@/i18n/tx';
import { cleanCode, resetErrorKind, type ResetErrorKind } from '@/lib/passwordReset';
import learnBuddyLogo from '@/assets/learn-buddy-logo.png';

type Step = 'email' | 'code' | 'password' | 'link' | 'done';
// accepted: o envio foi aceito, mas o remetente (Gmail) não informa a entrega depois.
type Delivery = 'sent' | 'accepted' | 'delivered' | 'failed' | 'unknown';

const RESEND_WAIT = 20;
const POLL_MS = 3000;
const POLL_TRIES = 40;

/**
 * Recuperar senha por código: e-mail → código que chega no e-mail → nova senha.
 * O código é o do próprio login do Supabase (verifyOtp cuida da validade e do uso único).
 * Se o envio por código não estiver disponível, cai no e-mail com link do Supabase.
 */
const ForgotPassword = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();

  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState(() => { const s = location.state as { email?: unknown } | null; return typeof s?.email === 'string' ? s.email : ''; });
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [wait, setWait] = useState(0);
  const [emailId, setEmailId] = useState<string | null>(null);
  const [delivery, setDelivery] = useState<Delivery | null>(null);

  useEffect(() => {
    if (wait <= 0) return;
    const id = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(id);
  }, [wait]);

  // Depois do envio, pergunta ao servidor se o e-mail já chegou e avisa quando chegar.
  useEffect(() => {
    if (!emailId) return;
    let stopped = false;
    let tries = 0;
    let timer = 0;
    const check = async () => {
      if (stopped) return;
      tries += 1;
      const { data } = await supabase.functions.invoke('password-reset-code', { body: { action: 'status', id: emailId } });
      if (stopped) return;
      const status = (data?.status ?? 'unknown') as Delivery;
      if (status === 'delivered') {
        setDelivery('delivered');
        toast({ title: tx('Código entregue!'), description: tx('O código já chegou no seu e-mail. Se não estiver na caixa de entrada, olhe o spam.') });
        return;
      }
      if (status === 'failed') {
        setDelivery('failed');
        toast({ title: tx('O código não foi entregue'), description: tx('O seu e-mail recusou a mensagem. Confira o endereço ou peça outro código.'), variant: 'destructive' });
        return;
      }
      if (status === 'unknown' || tries >= POLL_TRIES) {
        setDelivery((d) => (d === 'sent' ? 'unknown' : d));
        return;
      }
      timer = window.setTimeout(() => void check(), POLL_MS);
    };
    timer = window.setTimeout(() => void check(), POLL_MS);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [emailId, toast]);

  const fail = (description: string) => toast({ title: t('settings.error'), description, variant: 'destructive' });

  const errorText = (kind: ResetErrorKind) => ({
    code_invalid: tx('Código errado ou vencido. Confira os números ou peça um novo código.'),
    weak: tx('Essa senha é fácil de adivinhar ou já apareceu em vazamentos. Escolha outra, com pelo menos 6 caracteres.'),
    same: tx('A nova senha precisa ser diferente da antiga.'),
    rate: tx('Muitas tentativas seguidas. Espere alguns minutos e tente de novo.'),
    session: tx('O código expirou durante a troca. Peça um novo código.'),
    generic: tx('Não foi possível concluir agora. Tente de novo em alguns instantes.'),
  })[kind];

  const cleanEmail = email.trim().toLowerCase();

  /** Pede o código. Devolve false se nada foi enviado. */
  const requestCode = async (again = false): Promise<boolean> => {
    const { data, error } = await supabase.functions.invoke('password-reset-code', {
      body: { email: cleanEmail, lang: i18n.language },
    });
    if (!error && data?.method === 'code') {
      setWait(RESEND_WAIT);
      const id = typeof data?.emailId === 'string' ? data.emailId : null;
      setEmailId(id);
      setDelivery(id ? 'sent' : 'accepted');
      toast({
        title: again ? tx('Novo código enviado!') : tx('Código enviado!'),
        description: (again
          ? tx('Mandamos um novo código para {email}. Use só o mais recente.')
          : id
            ? tx('Mandamos o código para {email}. Avisamos aqui quando ele chegar.')
            : tx('Mandamos o código para {email}. Ele chega em instantes; se não estiver na caixa de entrada, olhe o spam.')
        ).replace('{email}', cleanEmail),
      });
      return true;
    }
    // Muitos pedidos: o servidor diz quantos segundos faltam.
    let body: { error?: string; retryAfter?: number; reason?: string } | null = null;
    try {
      const ctx = (error as { context?: Response } | null)?.context;
      body = ctx && typeof ctx.json === 'function' ? await ctx.clone().json() : null;
    } catch { /* corpo ilegível */ }
    if (body?.error === 'too_many') {
      const minutes = Math.max(1, Math.ceil((body.retryAfter ?? 60) / 60));
      fail(tx('Você já pediu o código 6 vezes nesta hora. Tente de novo em {n} min.').replace('{n}', String(minutes)));
      return false;
    }
    if (body?.error === 'no_account') {
      fail(tx('Não existe conta com esse e-mail. Digite o e-mail cadastrado na sua conta.'));
      return false;
    }
    if (body?.error === 'send_failed') {
      // O código foi gerado mas o e-mail não saiu; o login só libera outro envio depois de 1 minuto.
      fail(tx('Não conseguimos enviar o código agora. Espere 1 minuto e tente de novo.') + (body.reason ? ` (${body.reason})` : ''));
      return false;
    }
    if (body?.error === 'invalid_email') {
      fail(t('auth.invalidEmail'));
      return false;
    }
    // Código indisponível (ou função fora do ar): envia o e-mail com link, que sempre funciona.
    const { error: linkErr } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (linkErr) {
      fail(resetErrorKind(linkErr) === 'rate'
        ? tx('Um e-mail de recuperação acabou de ser pedido. Espere 1 minuto e tente de novo.')
        : t('settings.resetError'));
      return false;
    }
    toast({ title: tx('E-mail enviado!'), description: t('auth.resetEmailSentDesc') });
    setStep('link');
    return false;
  };

  const handleEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      fail(t('auth.invalidEmail'));
      return;
    }
    setLoading(true);
    try {
      if (await requestCode()) {
        setCode('');
        setStep('code');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (wait > 0 || loading) return;
    setLoading(true);
    try {
      if (await requestCode(true)) setCode('');
    } finally {
      setLoading(false);
    }
  };

  const handleCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const token = cleanCode(code);
    if (token.length < 6) {
      fail(tx('Digite os números do código que chegou no seu e-mail.'));
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.verifyOtp({ email: cleanEmail, token, type: 'recovery' });
    setLoading(false);
    if (error) {
      fail(errorText(resetErrorKind(error)));
      return;
    }
    setStep('password');
  };

  const handlePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 6) {
      fail(t('auth.passwordMinLength'));
      return;
    }
    if (password !== confirm) {
      fail(t('auth.passwordsDoNotMatch'));
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      const kind = resetErrorKind(error);
      fail(errorText(kind));
      if (kind === 'session') setStep('email');
      return;
    }
    setStep('done');
  };

  const shell = (children: React.ReactNode, back: () => void = () => navigate('/auth')) => (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <SEO title="Recuperar Senha — Learn Buddy" description="Recupere sua senha do Learn Buddy de forma segura." path="/forgot-password" />
      <Button variant="ghost" size="icon" className="absolute top-4 left-4" onClick={back} aria-label={t('auth.backToLogin')}>
        <ArrowLeft className="h-5 w-5" />
      </Button>
      <div className="absolute top-4 right-4"><LanguageSelector /></div>
      <div className="w-full max-w-md space-y-8">
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <img src={learnBuddyLogo} alt="Learn Buddy" className="h-14 w-14 rounded-xl object-cover" loading="eager" />
          </div>
          <h1 className="font-display text-2xl font-bold text-foreground">Learn Buddy — {t('auth.forgotPassword')}</h1>
        </div>
        {children}
      </div>
    </div>
  );

  const spamNote = (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-left dark:border-amber-800 dark:bg-amber-950/30">
      <div className="flex items-center gap-2 text-sm font-medium text-amber-700 dark:text-amber-400">
        <AlertTriangle className="h-4 w-4 flex-shrink-0" />
        <span>{t('auth.checkSpamTitle')}</span>
      </div>
      <p className="mt-1 text-sm text-amber-600 dark:text-amber-500">{t('auth.checkSpamDesc')}</p>
    </div>
  );

  if (step === 'done') {
    return shell(
      <Card className="text-center">
        <CardContent className="space-y-4 pb-6 pt-8">
          <CheckCircle className="mx-auto h-16 w-16 text-primary" />
          <h2 className="text-xl font-bold text-foreground">{t('settings.passwordUpdated')}</h2>
          <p className="text-muted-foreground">{tx('Pronto! Você já está conectado com a nova senha.')}</p>
          <Button onClick={() => navigate('/')} className="mt-2">{t('settings.goHome')}</Button>
        </CardContent>
      </Card>,
    );
  }

  if (step === 'link') {
    return shell(
      <Card className="text-center">
        <CardContent className="space-y-4 pb-6 pt-8">
          <CheckCircle className="mx-auto h-16 w-16 text-primary" />
          <h2 className="text-xl font-bold text-foreground">{t('auth.resetEmailSentTitle')}</h2>
          <p className="text-muted-foreground">{t('auth.resetEmailSentDesc')}</p>
          {spamNote}
          <p className="text-sm text-muted-foreground">{t('auth.resetLinkInfo')}</p>
          <Button onClick={() => navigate('/auth')} variant="outline">{t('auth.backToLogin')}</Button>
        </CardContent>
      </Card>,
    );
  }

  if (step === 'code') {
    return shell(
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <KeyRound className="h-5 w-5 text-primary" />
            {tx('Digite o código')}
          </CardTitle>
          <CardDescription>
            {tx('Enviamos um código para {email}. Ele vale por pouco tempo e só pode ser usado uma vez.').replace('{email}', cleanEmail)}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {delivery && delivery !== 'unknown' && (
            <div
              role="status"
              aria-live="polite"
              className={`flex items-center gap-2 rounded-lg border p-3 text-sm ${
                delivery === 'failed' ? 'border-destructive/40 text-destructive' : 'border-primary/30 text-foreground'
              }`}
            >
              {delivery === 'sent' && <Loader2 className="h-4 w-4 flex-shrink-0 animate-spin text-primary" />}
              {(delivery === 'delivered' || delivery === 'accepted') && <CheckCircle className="h-4 w-4 flex-shrink-0 text-primary" />}
              {delivery === 'failed' && <AlertTriangle className="h-4 w-4 flex-shrink-0" />}
              <span>
                {delivery === 'sent' && tx('Código enviado. Esperando chegar no seu e-mail…')}
                {delivery === 'delivered' && tx('Código entregue no seu e-mail.')}
                {delivery === 'accepted' && tx('Código enviado para o seu e-mail.')}
                {delivery === 'failed' && tx('O código não foi entregue. Confira o e-mail ou peça outro.')}
              </span>
            </div>
          )}
          <form onSubmit={handleCode} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="recovery-code">{tx('Código')}</Label>
              <Input
                id="recovery-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="000000"
                value={code}
                onChange={(e) => setCode(cleanCode(e.target.value))}
                className="text-center font-mono text-2xl tracking-[0.4em]"
                disabled={loading}
                autoFocus
              />
            </div>
            <Button type="submit" className="w-full" disabled={loading || cleanCode(code).length < 6}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {tx('Confirmar código')}
            </Button>
          </form>
          {spamNote}
          <div className="flex flex-col items-center gap-1 text-sm">
            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={wait > 0 || loading}
              className="text-primary hover:underline disabled:text-muted-foreground disabled:no-underline"
            >
              {wait > 0
                ? tx('Reenviar código em {n} s').replace('{n}', String(wait))
                : tx('Reenviar código')}
            </button>
            <button type="button" onClick={() => { setEmailId(null); setDelivery(null); setStep('email'); }} className="text-muted-foreground hover:underline">
              {tx('Usar outro e-mail')}
            </button>
          </div>
        </CardContent>
      </Card>,
      () => setStep('email'),
    );
  }

  if (step === 'password') {
    return shell(
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Lock className="h-5 w-5 text-primary" />
            {t('settings.newPassword')}
          </CardTitle>
          <CardDescription>{tx('Código confirmado. Agora escolha a sua nova senha.')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handlePassword} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-password">{t('settings.newPassword')}</Label>
              <div className="relative">
                <Input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••"
                  disabled={loading}
                  autoFocus
                />
                <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}>
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </Button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirm-password">{t('auth.confirmPassword')}</Label>
              <Input
                id="confirm-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                placeholder="••••••"
                disabled={loading}
              />
            </div>
            <p className="text-xs text-muted-foreground">{t('auth.passwordHint')}</p>
            <Button type="submit" className="w-full" disabled={loading || !password || !confirm}>
              {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {t('settings.updatePassword')}
            </Button>
          </form>
        </CardContent>
      </Card>,
      () => setStep('code'),
    );
  }

  return shell(
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Mail className="h-5 w-5 text-primary" />
          {t('auth.recoverAccount')}
        </CardTitle>
        <CardDescription>{tx('Digite o e-mail cadastrado na sua conta. Vamos enviar um código para ele, e com o código você cria uma nova senha.')}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleEmail} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="recovery-email">{t('auth.email')}</Label>
            <div className="relative">
              <Mail className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="recovery-email"
                type="email"
                autoComplete="email"
                placeholder="seu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="pl-10"
                disabled={loading}
                autoFocus
              />
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={loading || !email.trim()}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {tx('Enviar código')}
          </Button>
        </form>
        <div className="mt-4 text-center">
          <button type="button" onClick={() => navigate('/auth')} className="text-sm text-primary hover:underline">
            {t('auth.backToLogin')}
          </button>
        </div>
      </CardContent>
    </Card>,
  );
};

export default ForgotPassword;
