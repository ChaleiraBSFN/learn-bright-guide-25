import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { DEFAULT_SITE_SETTINGS, SITE_SETTINGS_EVENT, mergeSiteSettings, type SiteSettings } from "@/lib/siteSettings";

let cache: SiteSettings | null = null;
let request: Promise<SiteSettings> | null = null;

const fetchSettings = async (): Promise<SiteSettings> => {
  const { data } = await supabase
    .from("ai_config")
    .select("config_data")
    .eq("section", "site_settings")
    .eq("sort_order", 0)
    .maybeSingle();
  return mergeSiteSettings(data?.config_data);
};

/** Recarrega para todo mundo nesta aba (usado depois que o admin salva). */
export const refreshSiteSettings = async () => {
  request = null;
  cache = await fetchSettings();
  window.dispatchEvent(new CustomEvent(SITE_SETTINGS_EVENT, { detail: cache }));
  return cache;
};

/** Configurações do site definidas no painel admin (com padrões enquanto carrega). */
export function useSiteSettings() {
  const [settings, setSettings] = useState<SiteSettings>(cache ?? DEFAULT_SITE_SETTINGS);
  const [loaded, setLoaded] = useState(Boolean(cache));

  useEffect(() => {
    let alive = true;
    if (!cache) {
      request ??= fetchSettings().catch(() => DEFAULT_SITE_SETTINGS);
      request.then((s) => {
        cache = s;
        if (alive) { setSettings(s); setLoaded(true); }
      });
    }
    const onChange = (e: Event) => setSettings((e as CustomEvent<SiteSettings>).detail);
    window.addEventListener(SITE_SETTINGS_EVENT, onChange);
    return () => { alive = false; window.removeEventListener(SITE_SETTINGS_EVENT, onChange); };
  }, []);

  return { settings, loaded };
}
