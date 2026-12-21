import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Loader2, Plus, RotateCcw, Save, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { refreshSiteSettings } from "@/hooks/useSiteSettings";
import { MAX_PROMO_PERCENT, planPricing } from "@/lib/currency";
import { DEFAULT_SITE_SETTINGS, isSafeDownloadUrl, isValidAdUnitPath, mergeSiteSettings, type SiteSettings } from "@/lib/siteSettings";

export type SettingsSection = "site" | "features" | "ads" | "chat" | "pro";

/* ---------- campos reutilizáveis ---------- */
export const Field = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => (
  <label className="block space-y-1.5">
    <span className="text-sm font-semibold">{label}</span>
    {children}
    {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
  </label>
);

const Toggle = ({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) => (
  <div className="flex items-center justify-between gap-4 rounded-xl border border-foreground/10 bg-card/50 p-3">
    <div>
      <p className="text-sm font-semibold">{label}</p>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
    <Switch checked={checked} onCheckedChange={onChange} />
  </div>
);

const ListEditor = ({ items, onChange, placeholder }: { items: string[]; onChange: (v: string[]) => void; placeholder: string }) => {
  const [draft, setDraft] = useState("");
  const add = () => {
    const v = draft.trim();
    if (!v || items.includes(v)) return;
    onChange([...items, v].slice(0, 30));
    setDraft("");
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-1.5">
        {items.map((it) => (
          <span key={it} className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium">
            {it}
            <button type="button" aria-label={`Remover ${it}`} onClick={() => onChange(items.filter((x) => x !== it))} className="text-muted-foreground hover:text-destructive">
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        {items.length === 0 && <span className="text-xs text-muted-foreground">Vazio — usa o padrão do site.</span>}
      </div>
      <div className="flex gap-2">
        <Input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); add(); } }} placeholder={placeholder} maxLength={80} />
        <Button type="button" variant="outline" size="icon" onClick={add} aria-label="Adicionar"><Plus className="h-4 w-4" /></Button>
      </div>
    </div>
  );
};

/** ISO salvo no banco <-> valor do campo datetime-local (hora deste computador). */
const isoToLocalInput = (iso: string) => {
  const d = new Date(iso);
  if (!iso || Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const localInputToIso = (v: string) => {
  const d = new Date(v);
  return v && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
};

const Card = ({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) => (
  <section className="liquid-glass space-y-4 rounded-2xl p-5">
    <div>
      <h3 className="font-display text-lg font-bold">{title}</h3>
      {desc && <p className="text-sm text-muted-foreground">{desc}</p>}
    </div>
    {children}
  </section>
);

/**
 * Editor das configurações do site. Salva em ai_config/site_settings
 * (o banco só aceita a escrita de contas com papel admin).
 */
export function SiteSettingsEditor({ section }: { section: SettingsSection }) {
  const { toast } = useToast();
  const [saved, setSaved] = useState<SiteSettings | null>(null);
  const [s, setS] = useState<SiteSettings>(DEFAULT_SITE_SETTINGS);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    supabase.from("ai_config").select("config_data").eq("section", "site_settings").eq("sort_order", 0).maybeSingle()
      .then(({ data }) => { const m = mergeSiteSettings(data?.config_data); setSaved(m); setS(m); });
  }, []);

  const dirty = useMemo(() => saved !== null && JSON.stringify(saved) !== JSON.stringify(s), [saved, s]);

  const set = <K extends keyof SiteSettings>(key: K, patch: Partial<SiteSettings[K]>) =>
    setS((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  const save = async () => {
    if (s.rewardedAds.enabled && !isValidAdUnitPath(s.rewardedAds.adUnitPath)) {
      toast({ title: "Bloco do Ad Manager inválido", description: "Use o formato /código-da-rede/nome-do-bloco.", variant: "destructive" });
      return;
    }
    if (s.promo.enabled && s.promo.endsAt && Date.parse(s.promo.endsAt) <= Date.now()) {
      toast({ title: "A data final da promoção já passou", description: "Escolha uma data no futuro ou deixe o campo vazio.", variant: "destructive" });
      return;
    }
    setSaving(true);
    const clean: SiteSettings = {
      ...s,
      promo: {
        ...s.promo,
        percent: Math.min(MAX_PROMO_PERCENT, Math.max(1, Math.round(Number(s.promo.percent) || 1))),
        label: s.promo.label.trim(),
      },
      rewardedAds: {
        ...s.rewardedAds,
        adUnitPath: s.rewardedAds.adUnitPath.trim(),
        creditsPerAd: Math.min(50, Math.max(1, Math.round(s.rewardedAds.creditsPerAd))),
        dailyLimit: Math.min(20, Math.max(1, Math.round(s.rewardedAds.dailyLimit))),
      },
      home: { ...s.home, defaultDailyMinutes: Math.min(240, Math.max(5, Math.round(s.home.defaultDailyMinutes))) },
    };
    const { data: existing } = await supabase.from("ai_config").select("id").eq("section", "site_settings").eq("sort_order", 0).maybeSingle();
    const payload = { config_data: clean as unknown as never, updated_at: new Date().toISOString() };
    const { error } = existing
      ? await supabase.from("ai_config").update(payload).eq("id", existing.id)
      : await supabase.from("ai_config").insert({ section: "site_settings", sort_order: 0, ...payload });
    setSaving(false);
    if (error) {
      toast({ title: "Não foi possível salvar", description: "Confira se sua conta tem o papel de admin.", variant: "destructive" });
      return;
    }
    setSaved(clean);
    setS(clean);
    await refreshSiteSettings();
    toast({ title: "Salvo! ✅", description: "As mudanças já valem para todos os visitantes." });
  };

  if (!saved) return <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;

  return (
    <div className="space-y-5 pb-24">
      {section === "site" && (
        <>
          <Card title="Faixa de aviso no topo" desc="Uma mensagem curta para todos os visitantes (promoções, manutenção, novidades).">
            <Toggle label="Mostrar faixa" checked={s.announcement.enabled} onChange={(v) => set("announcement", { enabled: v })} />
            <Field label="Texto"><Input value={s.announcement.text} maxLength={160} onChange={(e) => set("announcement", { text: e.target.value })} placeholder="Ex.: Novidade: rotina de estudo com cronômetro!" /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Texto do link"><Input value={s.announcement.linkLabel} maxLength={40} onChange={(e) => set("announcement", { linkLabel: e.target.value })} placeholder="Ver agora" /></Field>
              <Field label="Link" hint="Endereço do site (ex.: /rotina) ou https://"><Input value={s.announcement.linkUrl} maxLength={300} onChange={(e) => set("announcement", { linkUrl: e.target.value })} placeholder="/rotina" /></Field>
            </div>
            <Field label="Estilo">
              <div className="flex gap-2">
                {(["info", "promo", "warning"] as const).map((tone) => (
                  <Button key={tone} type="button" size="sm" variant={s.announcement.tone === tone ? "default" : "outline"} onClick={() => set("announcement", { tone })}>
                    {tone === "info" ? "Informativo" : tone === "promo" ? "Promoção" : "Alerta"}
                  </Button>
                ))}
              </div>
            </Field>
          </Card>

          <Card title="Tela de abertura" desc="O que o aluno vê ao entrar no site.">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Título"><Input value={s.home.heroTitle} maxLength={80} onChange={(e) => set("home", { heroTitle: e.target.value })} /></Field>
              <Field label="Parte colorida do título"><Input value={s.home.heroHighlight} maxLength={40} onChange={(e) => set("home", { heroHighlight: e.target.value })} /></Field>
            </div>
            <Field label="Subtítulo"><Textarea value={s.home.heroSubtitle} maxLength={400} rows={3} onChange={(e) => set("home", { heroSubtitle: e.target.value })} /></Field>
            <Field label="Texto do campo de busca"><Input value={s.home.inputPlaceholder} maxLength={80} onChange={(e) => set("home", { inputPlaceholder: e.target.value })} /></Field>
            <Field label="Sugestões de tema (botões abaixo da busca)"><ListEditor items={s.home.suggestions} onChange={(v) => set("home", { suggestions: v })} placeholder="Adicionar tema" /></Field>
            <Field label="Temas do desafio relâmpago" hint="Um por dia, em rodízio. Vazio usa a lista padrão."><ListEditor items={s.home.challengeTopics} onChange={(v) => set("home", { challengeTopics: v })} placeholder="Adicionar tema" /></Field>
            <Field label="Meta diária padrão (minutos)" hint="Usada quando o aluno ainda não criou rotina.">
              <Input type="number" min={5} max={240} value={s.home.defaultDailyMinutes} onChange={(e) => set("home", { defaultDailyMinutes: Number(e.target.value) || 20 })} className="w-32" />
            </Field>
            <div className="grid gap-2 sm:grid-cols-2">
              <Toggle label="Painel do dia" hint="Meta, sequência e nível" checked={s.home.showTodayPanel} onChange={(v) => set("home", { showTodayPanel: v })} />
              <Toggle label="Grade de atalhos" hint="Rotina, desafio, chat, Pro" checked={s.home.showStartGrid} onChange={(v) => set("home", { showStartGrid: v })} />
            </div>
          </Card>
        </>
      )}

      {section === "features" && (
        <Card title="Recursos do site" desc="Desligue um recurso para escondê-lo de todos os visitantes. Vale na hora, em todos os aparelhos.">
          <div className="grid gap-2 sm:grid-cols-2">
            <Toggle label="Gerar estudos" checked={s.features.studyGenEnabled} onChange={(v) => set("features", { studyGenEnabled: v })} />
            <Toggle label="Gerar exercícios" checked={s.features.exercisesEnabled} onChange={(v) => set("features", { exercisesEnabled: v })} />
            <Toggle label="Rotina com cronômetro" checked={s.features.routineEnabled} onChange={(v) => set("features", { routineEnabled: v })} />
            <Toggle label="Chat Buddy" checked={s.features.chatEnabled} onChange={(v) => set("features", { chatEnabled: v })} />
            <Toggle label="Trilha de conquistas" checked={s.features.trailEnabled} onChange={(v) => set("features", { trailEnabled: v })} />
            <Toggle label="Grupos de estudo" checked={s.features.groupsEnabled} onChange={(v) => set("features", { groupsEnabled: v })} />
            <Toggle label="Ranking" checked={s.features.rankingEnabled} onChange={(v) => set("features", { rankingEnabled: v })} />
            <Toggle label="Créditos" checked={s.features.creditsEnabled} onChange={(v) => set("features", { creditsEnabled: v })} />
            <Toggle label="Avisos de atualização" checked={s.features.updateNoticesEnabled} onChange={(v) => set("features", { updateNoticesEnabled: v })} />
          </div>
        </Card>
      )}

      {section === "ads" && (
        <>
          <Card title="Anúncios do AdSense (plano gratuito)" desc="Só aparecem ao lado de conteúdo completo e nunca para assinantes Pro.">
            <Toggle label="No fim de um estudo gerado" checked={s.ads.studyResult} onChange={(v) => set("ads", { studyResult: v })} />
            <Toggle label="No fim de uma lista de exercícios" checked={s.ads.exerciseResult} onChange={(v) => set("ads", { exerciseResult: v })} />
          </Card>
          <Card title="Anúncio premiado (ganhar créditos)" desc="Formato oficial do Google Ad Manager: o aluno escolhe assistir e ganha créditos ao terminar.">
            <Toggle label="Ativar anúncio premiado" checked={s.rewardedAds.enabled} onChange={(v) => set("rewardedAds", { enabled: v })} />
            <Field label="Caminho do bloco no Ad Manager" hint="No Ad Manager: Inventário → Blocos de anúncios → seu bloco do tipo Premiado (Rewarded). Formato /código-da-rede/nome-do-bloco.">
              <Input value={s.rewardedAds.adUnitPath} maxLength={200} onChange={(e) => set("rewardedAds", { adUnitPath: e.target.value })} placeholder="/1234567/learnbuddy_premiado" />
            </Field>
            {s.rewardedAds.adUnitPath && !isValidAdUnitPath(s.rewardedAds.adUnitPath) && (
              <p className="text-xs font-medium text-destructive">Formato inválido.</p>
            )}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Créditos por anúncio" hint="Entre 1 e 50.">
                <Input type="number" min={1} max={50} value={s.rewardedAds.creditsPerAd} onChange={(e) => set("rewardedAds", { creditsPerAd: Number(e.target.value) || 1 })} />
              </Field>
              <Field label="Limite por aluno a cada 24 h" hint="Entre 1 e 20.">
                <Input type="number" min={1} max={20} value={s.rewardedAds.dailyLimit} onChange={(e) => set("rewardedAds", { dailyLimit: Number(e.target.value) || 1 })} />
              </Field>
            </div>
          </Card>
        </>
      )}

      {section === "chat" && (
        <Card title="Chat Buddy" desc="Textos do chat. Campos vazios usam o padrão.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Título"><Input value={s.chat.title} maxLength={40} onChange={(e) => set("chat", { title: e.target.value })} /></Field>
            <Field label="Subtítulo"><Input value={s.chat.subtitle} maxLength={80} onChange={(e) => set("chat", { subtitle: e.target.value })} /></Field>
          </div>
          <Field label="Mensagem de boas-vindas"><Textarea value={s.chat.welcome} maxLength={300} rows={2} onChange={(e) => set("chat", { welcome: e.target.value })} /></Field>
          <Field label="Perguntas sugeridas"><ListEditor items={s.chat.suggestions} onChange={(v) => set("chat", { suggestions: v })} placeholder="Ex.: Me explique fotossíntese" /></Field>
        </Card>
      )}

      {section === "pro" && (() => {
        const preview = planPricing("pt-BR", { ...s.promo, enabled: true, endsAt: "" });
        return (
          <Card title="Promoção do Pro" desc="Desconto em porcentagem. Vale no site e no pagamento do Stripe ao mesmo tempo. Quem já assina não muda de preço.">
            <Toggle label="Promoção ligada" hint="Desligada, todo mundo paga o preço normal." checked={s.promo.enabled} onChange={(v) => set("promo", { enabled: v })} />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Desconto (%)" hint={`De 1 a ${MAX_PROMO_PERCENT}.`}>
                <Input type="number" inputMode="numeric" min={1} max={MAX_PROMO_PERCENT} step={1} value={s.promo.percent}
                  onChange={(e) => set("promo", { percent: Math.min(MAX_PROMO_PERCENT, Math.max(0, Math.round(Number(e.target.value) || 0))) })} />
              </Field>
              <Field label="Nome da promoção" hint="Opcional, ex.: Volta às aulas"><Input value={s.promo.label} maxLength={30} onChange={(e) => set("promo", { label: e.target.value })} /></Field>
            </div>
            <Field label="Por quanto tempo o assinante paga menos">
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant={s.promo.duration === "once" ? "default" : "outline"} onClick={() => set("promo", { duration: "once" })}>Só no 1º mês</Button>
                <Button type="button" size="sm" variant={s.promo.duration === "forever" ? "default" : "outline"} onClick={() => set("promo", { duration: "forever" })}>Todas as mensalidades</Button>
              </div>
            </Field>
            <Field label="Termina em" hint="Opcional. Vazio = fica valendo até você desligar.">
              <div className="flex gap-2">
                <Input type="datetime-local" value={isoToLocalInput(s.promo.endsAt)} onChange={(e) => set("promo", { endsAt: localInputToIso(e.target.value) })} />
                {s.promo.endsAt && <Button type="button" variant="outline" size="icon" aria-label="Limpar data final" onClick={() => set("promo", { endsAt: "" })}><X className="h-4 w-4" /></Button>}
              </div>
            </Field>
            <p className="rounded-xl bg-primary/10 p-3 text-sm">
              {preview.promo
                ? <>Com {preview.promo.percent}% de desconto: <strong>{preview.price}/mês</strong> (preço normal {preview.original}).</>
                : <>Escolha um desconto de 1 a {MAX_PROMO_PERCENT}%. Preço normal: {preview.original}/mês.</>}
            </p>
          </Card>
        );
      })()}

      {section === "pro" && (
        <Card title="Página Buddy Pro" desc="Textos de destaque da página /pro. Os benefícios e o preço vêm do plano real.">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Título"><Input value={s.pro.headline} maxLength={60} onChange={(e) => set("pro", { headline: e.target.value })} /></Field>
            <Field label="Parte colorida"><Input value={s.pro.highlight} maxLength={30} onChange={(e) => set("pro", { highlight: e.target.value })} /></Field>
          </div>
          <Field label="Subtítulo" hint="Vazio usa o texto padrão."><Textarea value={s.pro.subheadline} maxLength={300} rows={2} onChange={(e) => set("pro", { subheadline: e.target.value })} /></Field>
          <Field label="Texto do botão" hint="Vazio usa 'Assinar por (preço)'."><Input value={s.pro.ctaLabel} maxLength={40} onChange={(e) => set("pro", { ctaLabel: e.target.value })} /></Field>
        </Card>
      )}

      {section === "pro" && (
        <Card title="App para PC (Windows)" desc="No Windows, o botão App baixa este instalador .exe. Nos outros aparelhos abre a página de instalação.">
          <Field label="Link do instalador .exe" hint="Precisa começar com https://. Ex.: link de uma versão no GitHub Releases.">
            <Input value={s.app.windowsUrl} maxLength={500} onChange={(e) => set("app", { windowsUrl: e.target.value })} />
          </Field>
          {s.app.windowsUrl && !isSafeDownloadUrl(s.app.windowsUrl) && <p className="text-xs text-destructive">O link precisa ser https.</p>}
          <Field label="Versão mostrada" hint="Opcional, ex.: 1.0.0"><Input value={s.app.windowsVersion} maxLength={20} onChange={(e) => set("app", { windowsVersion: e.target.value })} /></Field>
        </Card>
      )}

      {/* Barra de salvar fixa */}
      <div className={`fixed inset-x-0 bottom-0 z-40 border-t border-foreground/10 bg-background/85 backdrop-blur-xl transition-transform ${dirty ? "translate-y-0" : "translate-y-full"}`}>
        <div className="container flex max-w-5xl items-center justify-between gap-3 py-3">
          <p className="text-sm font-medium">Você tem mudanças não salvas.</p>
          <div className="flex gap-2">
            <Button variant="ghost" onClick={() => setS(saved)} className="gap-2"><RotateCcw className="h-4 w-4" /> Descartar</Button>
            <Button onClick={save} disabled={saving} className="gap-2">{saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Salvar</Button>
          </div>
        </div>
      </div>
    </div>
  );
}
