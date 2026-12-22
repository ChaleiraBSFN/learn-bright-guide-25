import { useEffect, useState } from "react";
import { Bell, BellRing, Loader2 } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import { tx } from "@/i18n/tx";
import { disablePushHere, enablePush, isPushOnHere, pushSupport, sendTestPush } from "@/lib/push";

const HOURS = Array.from({ length: 16 }, (_, i) => i + 6);
const prefs = () => (supabase as any).from("exam_reminder_prefs");

/** Liga os avisos neste aparelho e escolhe a hora. O envio, só de segunda a sexta, é do servidor. */
export function ExamReminders() {
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [support, setSupport] = useState(pushSupport);
  const [on, setOn] = useState(false);
  const [hour, setHour] = useState(18);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    void (async () => {
      const [active, { data }] = await Promise.all([isPushOnHere(), prefs().select("hour, enabled").maybeSingle()]);
      if (!alive) return;
      if (data) setHour(data.hour);
      setOn(active && data?.enabled === true);
    })();
    return () => { alive = false; };
  }, [user]);

  const savePrefs = async (nextHour: number) => {
    const { error } = await prefs().upsert({
      user_id: user!.id, enabled: true, hour: nextHour, lang: i18n.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Sao_Paulo",
    });
    if (error) throw error;
  };
  const fail = () => toast({ title: tx("Não foi possível ligar os lembretes. Tente de novo."), variant: "destructive" });

  const toggle = async (next: boolean) => {
    setBusy(true);
    try {
      if (next) {
        if ((await enablePush()) === "denied") setSupport(pushSupport());
        else { await savePrefs(hour); setOn(true); }
      } else {
        await disablePushHere();
        setOn(false);
      }
    } catch { fail(); }
    setBusy(false);
  };

  const changeHour = async (next: number) => {
    const before = hour;
    setHour(next);
    if (!on) return;
    try { await savePrefs(next); } catch { setHour(before); fail(); }
  };

  const test = async () => {
    setBusy(true);
    const ok = await sendTestPush().catch(() => false);
    toast(ok ? { title: tx("Aviso de teste enviado!") } : { title: tx("O aviso de teste não chegou. Desligue e ligue os lembretes de novo."), variant: "destructive" });
    setBusy(false);
  };

  const blocked = !user ? tx("Entre na sua conta para receber os lembretes.")
    : support === "denied" ? tx("As notificações estão bloqueadas. Libere nas configurações do navegador para este site.")
    : support === "ios-install" ? tx("No iPhone, adicione o site à Tela de Início (Compartilhar) e abra por lá para ligar os lembretes.")
    : support === "unsupported" ? tx("Este aparelho não recebe notificações do site. Abra no navegador Chrome, Edge ou Firefox.")
    : null;

  return (
    <section aria-labelledby="exam-reminders" className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-3">
        {on ? <BellRing className="mt-0.5 h-5 w-5 shrink-0 text-primary" /> : <Bell className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />}
        <div className="min-w-0 flex-1">
          <h2 id="exam-reminders" className="font-semibold">{tx("Lembretes de estudo")}</h2>
          <p className="text-sm text-muted-foreground">{blocked ?? tx("Um aviso por dia, de segunda a sexta, nos dias de estudo antes de cada prova.")}</p>
        </div>
        {!blocked && (busy ? <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /> : <Switch checked={on} onCheckedChange={toggle} aria-labelledby="exam-reminders" />)}
      </div>
      {!user && <Button className="mt-3" size="sm" onClick={() => navigate("/auth")}>{tx("Entrar")}</Button>}
      {!blocked && on && (
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-border pt-3 text-sm">
          <label htmlFor="reminder-hour">{tx("Avisar às")}</label>
          <select id="reminder-hour" value={hour} onChange={(e) => void changeHour(Number(e.target.value))} className="h-10 rounded-lg border border-input bg-background px-2 font-semibold">
            {HOURS.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
          </select>
          <Button variant="outline" size="sm" className="ml-auto" disabled={busy} onClick={() => void test()}>{tx("Enviar teste")}</Button>
        </div>
      )}
    </section>
  );
}
