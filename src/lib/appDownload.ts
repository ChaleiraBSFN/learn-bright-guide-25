import type { NavigateFunction } from "react-router-dom";
import { isSafeDownloadUrl, isWindowsDesktop, type SiteSettings } from "@/lib/siteSettings";

/** No Windows baixa o instalador .exe; nos outros aparelhos abre a página de instalação. */
export function openAppDownload(navigate: NavigateFunction, settings: SiteSettings) {
  const url = settings.app?.windowsUrl ?? "";
  if (isWindowsDesktop() && isSafeDownloadUrl(url)) {
    const a = document.createElement("a");
    a.href = url;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    return;
  }
  navigate("/install");
}
