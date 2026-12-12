import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Download } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSiteSettings } from '@/hooks/useSiteSettings';
import { openAppDownload } from '@/lib/appDownload';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export const InstallButton = () => {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const navigate = useNavigate();
  const { t } = useTranslation();
  const { settings: siteSettings } = useSiteSettings();

  useEffect(() => {
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    window.addEventListener('beforeinstallprompt', handler);
    window.addEventListener('appinstalled', () => setIsInstalled(true));
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleClick = async () => {
    if (/Windows NT/i.test(navigator.userAgent)) { openAppDownload(navigate, siteSettings); return; }
    if (deferredPrompt) {
      const confirmed = window.confirm(t('install.confirmInstall'));
      if (!confirmed) return;
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') setIsInstalled(true);
      setDeferredPrompt(null);
    } else {
      openAppDownload(navigate, siteSettings);
    }
  };

  if (isInstalled) return null;

  return (
    <Button variant="outline" size="sm" onClick={handleClick} className="gap-2">
      <Download className="h-4 w-4" />
      <span className="hidden sm:inline">{t('install.downloadApp')}</span>
    </Button>
  );
};
