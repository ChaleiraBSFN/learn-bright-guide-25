import { useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Loader2, PowerOff, Wrench } from "lucide-react";
import { Button } from "@/components/ui/button";
import { UnderDevelopmentDialog } from "@/components/UnderDevelopmentDialog";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useSectionFlag } from "@/hooks/useSectionFlag";
import { FEATURES, featureState, type FeatureName } from "@/lib/featureGates";
import { tx } from "@/i18n/tx";

/**
 * Estado de um recurso segundo o painel admin.
 * - `visible`: falso quando o recurso foi desligado em "Recursos" (esconda o botão/atalho);
 * - `on`: ligado de verdade (use para partes que só somem, como banners e seções);
 * - `guard(fn)`: roda `fn` ou abre o aviso "em desenvolvimento"; renderize `dialog` junto.
 */
export function useFeature(name: FeatureName) {
  const { settings, loaded } = useSiteSettings();
  const def: { setting?: string; flag?: string } = FEATURES[name];
  const { flag, loading } = useSectionFlag(def.flag ?? "");
  const [open, setOpen] = useState(false);
  const state = featureState(name, settings.features, def.flag ? { [def.flag]: flag ? flag.enabled : undefined } : {});

  const guard = (fn: () => void) => () => {
    if (state === "on") fn();
    else if (state === "dev") setOpen(true);
  };
  const dialog: ReactNode = open ? <UnderDevelopmentDialog open={open} onOpenChange={setOpen} flag={flag} /> : null;

  return { state, visible: state !== "off", on: state === "on", guard, dialog, ready: loaded && (!def.flag || !loading), flag };
}

/** Página inteira de um recurso: some quando desligado e mostra o aviso quando em desenvolvimento. */
export function FeatureRoute({ name, children }: { name: FeatureName; children: ReactNode }) {
  const navigate = useNavigate();
  const { state, ready, flag } = useFeature(name);

  if (!ready) {
    return <div className="flex min-h-screen items-center justify-center bg-background"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  if (state === "on") return <>{children}</>;

  const dev = state === "dev";
  const title = dev ? flag?.title || tx("Em desenvolvimento") : tx("Recurso indisponível");
  const message = dev
    ? flag?.message || tx("Estamos trabalhando nesta funcionalidade. Volte em breve!")
    : tx("Este recurso está desligado no momento. Tente de novo mais tarde.");
  const cta = dev && flag?.cta_url ? flag : null;

  return (
    <main className="flex min-h-screen items-center justify-center bg-background p-6">
      <section className="liquid-glass w-full max-w-md space-y-4 rounded-3xl p-8 text-center" data-testid="feature-blocked">
        <span className={`mx-auto grid h-16 w-16 place-items-center rounded-full ${dev ? "bg-amber-500/15 text-amber-500" : "bg-foreground/10 text-muted-foreground"}`}>
          {dev ? <Wrench className="h-8 w-8" /> : <PowerOff className="h-8 w-8" />}
        </span>
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        <p className="text-muted-foreground">{message}</p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Button variant="outline" className="gap-2" onClick={() => navigate("/")}><ArrowLeft className="h-4 w-4" />{tx("Voltar ao início")}</Button>
          {cta?.cta_url && (
            <Button onClick={() => (cta.cta_url!.startsWith("http") ? window.open(cta.cta_url!, "_blank", "noopener,noreferrer") : navigate(cta.cta_url!))}>
              {cta.cta_label || tx("Saiba mais")}
            </Button>
          )}
        </div>
      </section>
    </main>
  );
}
