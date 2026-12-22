// Primeiro de tudo: guarda o aviso de recuperação de senha antes de o login ler o link.
import "./lib/recoveryFlag";
import { createRoot } from "react-dom/client";
import { HelmetProvider } from "react-helmet-async";
import App from "./App.tsx";
import "./index.css";
import "./styles/light-theme.css";
import { i18nReady } from "./i18n";
import { startVersionCheck } from "./lib/versionCheck";
import { startScrollIdleFlag } from "./lib/scrollIdle";

const isInIframe = (() => {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
})();

const isLovablePreviewHost =
  window.location.hostname.includes("id-preview--") ||
  window.location.hostname.includes("lovableproject.com") ||
  window.location.hostname.endsWith(".lovable.app");

const isPreviewOrEditor = isInIframe || isLovablePreviewHost;

const isAppCache = (name: string) =>
  /(^|-)precache-v\d+-|(^|-)runtime-|(^|-)googleAnalytics-/.test(name) ||
  name.includes("workbox") ||
  name.includes("supabase-api") ||
  name.includes("vite") ||
  name.includes("learn-buddy") ||
  name.includes("studdy-buddy");

const reloadOnceWithFreshUrl = (key: string) => {
  try {
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
  } catch {}

  const url = new URL(window.location.href);
  url.searchParams.set("_fresh", Date.now().toString());
  window.location.replace(url.toString());
};

const removeStaleServiceWorkersAndCaches = async (forcePreviewFreshness = false) => {
  try {
    // O push-sw.js só recebe os lembretes de prova: apagá-lo desligaria as notificações do aluno.
    const registrations = (await navigator.serviceWorker?.getRegistrations())?.filter(
      (r) => !(r.active ?? r.waiting ?? r.installing)?.scriptURL.endsWith("/push-sw.js")
    );

    await Promise.allSettled(
      registrations?.map((registration) => registration.update()) ?? []
    );

    let deletedCacheCount = 0;
    if ("caches" in window) {
      const cacheNames = await caches.keys();
      const staleCacheNames = forcePreviewFreshness
        ? cacheNames
        : cacheNames.filter(isAppCache);

      deletedCacheCount = staleCacheNames.length;
      await Promise.allSettled(staleCacheNames.map((name) => caches.delete(name)));
    }

    await Promise.allSettled(
      registrations?.map((registration) => registration.unregister()) ?? []
    );

    if (
      forcePreviewFreshness &&
      ((registrations?.length ?? 0) > 0 || deletedCacheCount > 0)
    ) {
      reloadOnceWithFreshUrl("lb-preview-freshness-reloaded-v2");
    }
  } catch {}
};

removeStaleServiceWorkersAndCaches(isPreviewOrEditor);
startVersionCheck();
startScrollIdleFlag();

const mount = () =>
  createRoot(document.getElementById("root")!).render(
    <HelmetProvider>
      <App />
    </HelmetProvider>
  );

// Waits only when the user's saved language is not the bundled default.
i18nReady.then(mount).catch(mount);