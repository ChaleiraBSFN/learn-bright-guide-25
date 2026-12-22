import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { useProfile } from '@/hooks/useProfile';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { useToast } from '@/hooks/use-toast';
import { ArrowLeft, Mail, Lock, User, Loader2, Eye, EyeOff, Sun, Moon, Palette, Crown } from 'lucide-react';
import { useTheme } from '@/hooks/useTheme';
import { useAccent, ACCENT_PRESETS } from '@/hooks/useAccent';
import { useSubscription } from '@/hooks/useSubscription';
import { SEO } from '@/components/SEO';
import { usePlanPrice } from '@/hooks/usePlanPrice';
import { StudyExperiencePanel } from '@/components/profile/StudyExperiencePanel';
import { WelcomeFlow } from '@/components/profile/WelcomeFlow';
import { tx } from '@/i18n/tx';

const Settings = () => {
  const { t, i18n } = useTranslation();
  const { price: planPrice } = usePlanPrice();
  const { user, loading: authLoading } = useAuth();
  const { profile, updateProfile } = useProfile();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { theme, setTheme } = useTheme();
  const { accent, setAccent } = useAccent();
  const { isBuddy } = useSubscription();


  const [displayName, setDisplayName] = useState(profile?.display_name || '');
  const [newEmail, setNewEmail] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);
  const [showCurrentEmail, setShowCurrentEmail] = useState(false);

  // O perfil chega depois da tela abrir: preenche o nome quando ele chega (sem apagar o que a pessoa digitou).
  useEffect(() => {
    if (profile?.display_name) setDisplayName((cur) => cur || profile.display_name || '');
  }, [profile?.display_name]);

  // Espera a sessão carregar: antes, recarregar a página logado mandava para o login.
  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (!user) return <Navigate to="/auth" replace />;

  const handleUpdateName = async () => {
    if (!displayName.trim() || displayName.trim().length < 2) {
      toast({ title: t('settings.error'), description: t('settings.nameMinLength'), variant: 'destructive' });
      return;
    }
    setSavingName(true);
    const { error } = await updateProfile({ display_name: displayName.trim() });
    setSavingName(false);
    if (error) {
      toast({ title: t('settings.error'), description: t('settings.updateError'), variant: 'destructive' });
    } else {
      toast({ title: t('settings.success'), description: t('settings.nameUpdated') });
    }
  };

  const handleUpdateEmail = async () => {
    if (!newEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newEmail)) {
      toast({ title: t('settings.error'), description: t('auth.invalidEmail'), variant: 'destructive' });
      return;
    }
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
    setSavingEmail(false);
    if (error) {
      toast({ title: t('settings.error'), description: t('settings.emailUpdateError'), variant: 'destructive' });
    } else {
      toast({ title: t('settings.success'), description: t('settings.emailConfirmationSent') });
      setNewEmail('');
    }
  };

  // Troca de senha pelo mesmo caminho da recuperação: código no e-mail e nova senha.
  const handleResetPassword = () => {
    navigate('/forgot-password', { state: { email: user.email ?? '' } });
  };

  return (
    <div className="min-h-screen bg-background">
      <SEO title="Configurações — Learn Buddy" description="Personalize sua conta, tema, nome e e-mail no Learn Buddy." path="/settings" />
      <div className="max-w-2xl mx-auto px-4 py-8">
        <Button variant="ghost" onClick={() => navigate('/')} className="mb-6 gap-2">
          <ArrowLeft className="h-4 w-4" />
          {t('header.back')}
        </Button>

        <h1 className="text-2xl font-bold text-foreground mb-6">{t('settings.title')}</h1>

        {/* Ano escolar e preferências de estudo */}
        <Card id="experiencia" className="mb-4 scroll-mt-24">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">⚙️ {tx('Minha experiência de estudos')}</CardTitle>
            <CardDescription>{tx('O ano escolar define a configuração inicial. Depois, ajuste do seu jeito.')}</CardDescription>
          </CardHeader>
          <CardContent>
            <StudyExperiencePanel />
          </CardContent>
        </Card>

        {/* Theme */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Palette className="h-5 w-5 text-primary" />
              {t('settings.appearance', 'Aparência')}
            </CardTitle>
            <CardDescription>
              {t('settings.appearanceDesc', 'Escolha o tema do site para uma experiência mais confortável.')}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`group relative rounded-xl border-2 p-4 text-left transition-all ${
                  theme === 'dark'
                    ? 'border-primary bg-primary/10 shadow-[0_0_30px_-5px_hsl(var(--primary)/0.5)]'
                    : 'border-border hover:border-primary/40'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <Moon className="h-5 w-5 text-primary" />
                  <span className="font-semibold text-foreground">{t('settings.themeDark', 'Escuro')}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('settings.themeDarkDesc', 'Recomendado. Reduz o cansaço visual.')}
                </p>
              </button>
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`group relative rounded-xl border-2 p-4 text-left transition-all ${
                  theme === 'light'
                    ? 'border-primary bg-primary/10 shadow-[0_0_30px_-5px_hsl(var(--primary)/0.5)]'
                    : 'border-border hover:border-primary/40'
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  <Sun className="h-5 w-5 text-accent" />
                  <span className="font-semibold text-foreground">{t('settings.themeLight', 'Claro')}</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  {t('settings.themeLightDesc', 'Ambientes bem iluminados.')}
                </p>
              </button>
            </div>

            <div className="mt-6 border-t border-border pt-5">
              <div className="mb-3 flex items-center gap-2">
                <Crown className="h-4 w-4 text-accent" />
                <span className="text-sm font-bold text-foreground">
                  {t('settings.accentTitle', 'Paleta de cores (Buddy)')}
                </span>
              </div>
              <p className="mb-3 text-xs text-muted-foreground">
                {isBuddy
                  ? t('settings.accentDesc', 'Personalize as cores principais das suas páginas.')
                  : t('settings.accentLocked', 'Exclusivo do plano Buddy. Assine para desbloquear.')}
              </p>
              <div className="flex flex-wrap gap-2">
                {ACCENT_PRESETS.map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    disabled={!isBuddy}
                    onClick={() => setAccent(preset.key)}
                    aria-label={preset.label}
                    className={`flex items-center gap-2 rounded-full border-2 px-3 py-1.5 text-xs font-semibold transition-all disabled:cursor-not-allowed disabled:opacity-50 ${
                      accent === preset.key ? 'border-primary bg-primary/10' : 'border-border hover:border-primary/40'
                    }`}
                  >
                    <span className="h-3 w-3 rounded-full" style={{ background: preset.swatch }} />
                    {preset.label}
                  </button>
                ))}
              </div>
              {!isBuddy && (
<Button variant="outline" size="sm" className="mt-3" onClick={() => navigate('/buddy')}>
                  {t('plans.upgradeCta', 'Assinar por apenas {{price}}', { price: planPrice })}
                </Button>
              )}
            </div>
          </CardContent>
        </Card>




        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="h-5 w-5 text-primary" />
              {t('settings.displayName')}
            </CardTitle>
            <CardDescription>{t('settings.displayNameDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Input value={displayName} onChange={(e) => setDisplayName(e.target.value)} placeholder={t('auth.displayNamePlaceholder')} maxLength={50} />
            <Button onClick={handleUpdateName} disabled={savingName} size="sm">
              {savingName && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {t('settings.save')}
            </Button>
          </CardContent>
        </Card>

        {/* Email */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Mail className="h-5 w-5 text-primary" />
              {t('settings.changeEmail')}
            </CardTitle>
            <CardDescription>{t('settings.changeEmailDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <Label className="text-sm text-muted-foreground">{t('settings.currentEmail')}</Label>
              <div className="flex items-center gap-2 mt-1">
                <p className="text-sm font-medium text-foreground">
                  {showCurrentEmail ? user.email : '••••••••@••••••'}
                </p>
                <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => setShowCurrentEmail(!showCurrentEmail)}>
                  {showCurrentEmail ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </Button>
              </div>
            </div>
            <div>
              <Label>{t('settings.newEmail')}</Label>
              <Input type="email" value={newEmail} onChange={(e) => setNewEmail(e.target.value)} placeholder={t('settings.newEmailPlaceholder')} className="mt-1" />
            </div>
            <p className="text-xs text-muted-foreground">{t('settings.emailConfirmNote')}</p>
            <Button onClick={handleUpdateEmail} disabled={savingEmail || !newEmail.trim()} size="sm">
              {savingEmail && <Loader2 className="h-4 w-4 mr-2 animate-spin" />}
              {t('settings.updateEmail')}
            </Button>
          </CardContent>
        </Card>

        {/* Password */}
        <Card className="mb-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Lock className="h-5 w-5 text-primary" />
              {t('settings.changePassword')}
            </CardTitle>
            <CardDescription>{t('settings.changePasswordDesc')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-muted-foreground">{t('settings.passwordResetInfo')}</p>
            <Button onClick={handleResetPassword} size="sm" variant="outline">
              {t('settings.sendResetEmail')}
            </Button>
          </CardContent>
        </Card>
      </div>
      <WelcomeFlow onRequest />
    </div>
  );
};

export default Settings;
