import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { Lock, Loader2, Eye, EyeOff, CheckCircle, Mail } from 'lucide-react';
import { LanguageSelector } from '@/components/LanguageSelector';
import { SEO } from '@/components/SEO';
import learnBuddyLogo from '@/assets/learn-buddy-logo.png';
import { tx } from '@/i18n/tx';
import { resetErrorKind } from '@/lib/passwordReset';
import { cameFromRecovery, clearRecoveryFlag } from '@/lib/recoveryFlag';

const ResetPassword = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { toast } = useToast();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [success, setSuccess] = useState(false);
  const [isRecovery, setIsRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [sessionReady, setSessionReady] = useState(false);

  useEffect(() => {
    // Listen for PASSWORD_RECOVERY event from the auth callback
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setIsRecovery(true);
        setSessionReady(true);
        if (session?.user?.email) {
          setRecoveryEmail(session.user.email);
        }
      }
    });

    // Check URL hash for recovery tokens
    const hash = window.location.hash;
    const params = new URLSearchParams(hash.replace('#', ''));
    const accessToken = params.get('access_token');
    const type = params.get('type');

    if (type === 'recovery' && accessToken) {
      setIsRecovery(true);
      // Set the session from the URL tokens
      const refreshToken = params.get('refresh_token') || '';
      supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      }).then(({ data }) => {
        setSessionReady(true);
        if (data?.user?.email) {
          setRecoveryEmail(data.user.email);
        }
      }).catch(() => {
        setSessionReady(true);
      });
    } else {
      // O login já leu o link antes desta página carregar: o vigia de main.tsx guardou o aviso.
      void supabase.auth.getSession().then(({ data }) => {
        if (data.session && cameFromRecovery()) {
          setIsRecovery(true);
          if (data.session.user?.email) setRecoveryEmail(data.session.user.email);
        }
        setSessionReady(true);
      });
    }

    return () => subscription.unsubscribe();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (recoveryEmail && email.trim().toLowerCase() !== recoveryEmail.toLowerCase()) {
      toast({ title: t('settings.error'), description: t('settings.emailMismatch'), variant: 'destructive' });
      return;
    }

    if (password.length < 6) {
      toast({ title: t('settings.error'), description: t('auth.passwordMinLength'), variant: 'destructive' });
      return;
    }
    if (password !== confirmPassword) {
      toast({ title: t('settings.error'), description: t('auth.passwordsDoNotMatch'), variant: 'destructive' });
      return;
    }

    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password });
    setSaving(false);

    if (error) {
      const kind = resetErrorKind(error);
      const description = kind === 'weak'
        ? tx('Essa senha é fácil de adivinhar ou já apareceu em vazamentos. Escolha outra, com pelo menos 6 caracteres.')
        : kind === 'same'
          ? tx('A nova senha precisa ser diferente da antiga.')
          : t('settings.passwordUpdateError');
      toast({ title: t('settings.error'), description, variant: 'destructive' });
    } else {
      clearRecoveryFlag();
      setSuccess(true);
      toast({ title: t('settings.success'), description: t('settings.passwordUpdated') });
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="absolute top-4 right-4"><LanguageSelector /></div>
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-8 pb-6 space-y-4">
            <CheckCircle className="h-16 w-16 text-primary mx-auto" />
            <h2 className="text-xl font-bold text-foreground">{t('settings.passwordUpdated')}</h2>
            <p className="text-muted-foreground">{t('settings.passwordUpdatedDesc')}</p>
            <Button onClick={() => navigate('/')} className="mt-4">
              {t('settings.goHome')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!sessionReady) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="absolute top-4 right-4"><LanguageSelector /></div>
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-muted-foreground text-sm">{t('settings.verifyingLink', 'Verificando link...')}</p>
        </div>
      </div>
    );
  }

  if (!isRecovery) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center px-4">
        <div className="absolute top-4 right-4"><LanguageSelector /></div>
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-8 pb-6 space-y-4">
            <Lock className="h-16 w-16 text-muted-foreground mx-auto" />
            <h2 className="text-xl font-bold text-foreground">{t('settings.invalidResetLink')}</h2>
            <p className="text-muted-foreground">{t('settings.invalidResetLinkDesc')}</p>
            <Button onClick={() => navigate('/forgot-password')} variant="outline" className="mt-2">
              {t('auth.forgotPassword')}
            </Button>
            <Button onClick={() => navigate('/')} className="mt-2">
              {t('settings.goHome')}
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex items-center justify-center px-4">
      <SEO title="Redefinir Senha — Learn Buddy" description="Redefina sua senha do Learn Buddy de forma segura." path="/reset-password" />
      <div className="absolute top-4 right-4"><LanguageSelector /></div>
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="flex justify-center mb-4">
            <img src={learnBuddyLogo} alt="Learn Buddy" className="h-14 w-14 rounded-xl object-cover" loading="eager" />
          </div>
          <h1 className="font-display text-2xl font-bold text-foreground">Learn Buddy — {t('settings.newPassword')}</h1>
          <p className="text-muted-foreground mt-1">{t('settings.newPasswordDesc')}</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Lock className="h-5 w-5 text-primary" />
              {t('settings.newPassword')}
            </CardTitle>
            <CardDescription>{t('settings.confirmEmailToReset')}</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-muted-foreground" />
                  {t('auth.email')}
                </Label>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t('settings.confirmYourEmail')}
                  className="mt-1"
                  required
                />
                <p className="text-xs text-muted-foreground mt-1">{t('settings.emailVerifyNote')}</p>
              </div>

              <div>
                <Label>{t('settings.newPassword')}</Label>
                <div className="relative mt-1">
                  <Input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••"
                    minLength={6}
                  />
                  <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? t('auth.hidePassword') : t('auth.showPassword')}>
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <div>
                <Label>{t('auth.confirmPassword')}</Label>
                <div className="relative mt-1">
                  <Input
                    type={showConfirm ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••"
                    minLength={6}
                  />
                  <Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0 h-full" onClick={() => setShowConfirm(!showConfirm)} aria-label={showConfirm ? t('auth.hidePassword') : t('auth.showPassword')}>
                    {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </Button>
                </div>
              </div>

              <p className="text-xs text-muted-foreground">{t('auth.passwordHint')}</p>
              
              <Button type="submit" className="w-full text-base font-bold py-5" disabled={saving || !email.trim()}>
                {saving && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
                🔐 {t('settings.updatePassword')}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export default ResetPassword;
