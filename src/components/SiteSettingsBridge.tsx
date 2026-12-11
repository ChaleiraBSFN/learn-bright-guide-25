import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { X } from "lucide-react";
import { useSiteSettings } from "@/hooks/useSiteSettings";

const DISMISS_KEY = "lb_announcement_dismissed";

/**
 * Aplica as configurações do painel admin no site inteiro:
 * - repassa os recursos ligados/desligados às telas que ainda leem lb_platform_settings;
 * - mostra a faixa de aviso no topo.
 */
export function SiteSettingsBridge() {
  const { settings, loaded } = useSiteSettings();
  const { pathname } = useLocation();
  const a = settings.announcement;
  const [dismissed, setDismissed] = useState(() => {
    try { return localStorage.getItem(DISMISS_KEY) ?? ""; } catch { return ""; }
  });

  useEffect(() => {
    if (!loaded) return;
    const next = JSON.stringify(settings.features);
    try {
      if (localStorage.getItem("lb_platform_settings") !== next) {
        localStorage.setItem("lb_platform_settings", next);
        window.dispatchEvent(new Event("lb_settings_changed"));
      }
    } catch { /* storage bloqueado */ }
  }, [loaded, settings.features]);

  if (!a.enabled || !a.text.trim() || dismissed === a.text || pathname.startsWith("/admin")) return null;

  const tone =
    a.tone === "promo" ? "from-accent/90 to-primary/90 text-primary-foreground"
    : a.tone === "warning" ? "from-destructive/90 to-accent/80 text-destructive-foreground"
    : "from-primary/90 to-secondary/80 text-primary-foreground";
  const url = a.linkUrl.trim();
  const internal = url.startsWith("/");
  const safeExternal = /^https:\/\//.test(url);

  return (
    <div className={`relative z-50 bg-gradient-to-r ${tone}`} role="region" aria-label="Aviso">
      <div className="container flex items-center justify-center gap-3 py-2 pr-10 text-center text-xs font-medium sm:text-sm">
        <span>{a.text}</span>
        {a.linkLabel && internal && <Link to={url} className="shrink-0 underline underline-offset-2">{a.linkLabel}</Link>}
        {a.linkLabel && safeExternal && <a href={url} target="_blank" rel="noopener noreferrer" className="shrink-0 underline underline-offset-2">{a.linkLabel}</a>}
      </div>
      <button
        type="button"
        aria-label="Fechar aviso"
        onClick={() => { setDismissed(a.text); try { localStorage.setItem(DISMISS_KEY, a.text); } catch { /* */ } }}
        className="absolute right-2 top-1/2 grid h-7 w-7 -translate-y-1/2 place-items-center rounded-full hover:bg-black/10"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
