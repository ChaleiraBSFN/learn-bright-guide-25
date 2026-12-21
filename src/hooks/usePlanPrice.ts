import { useTranslation } from "react-i18next";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { planPricing } from "@/lib/currency";

/** Preço do Pro no idioma atual, já com a promoção do painel admin (se estiver valendo). */
export function usePlanPrice() {
  const { i18n } = useTranslation();
  const { settings } = useSiteSettings();
  return planPricing(i18n.language, settings.promo);
}
