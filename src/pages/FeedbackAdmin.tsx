import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Flag, Loader2, RotateCcw, ThumbsDown, ThumbsUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SEO } from "@/components/SEO";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useAdmin } from "@/hooks/useAdmin";
import { useToast } from "@/hooks/use-toast";
import { feedbackSummary, type FeedbackCategory, type FeedbackRow, type FeedbackTool } from "@/lib/contentFeedback";

const TOOL_LABEL: Record<FeedbackTool, string> = { study: "Estudo", exercises: "Exercícios", plan: "Plano de estudos" };
const CATEGORY_LABEL: Record<FeedbackCategory, string> = {
  wrong: "Informação errada",
  confusing: "Explicação confusa",
  incomplete: "Faltou alguma coisa",
  other: "Outro problema",
};

type Filter = "open" | "resolved" | "ratings";

interface Query {
  select: (c: string) => Query;
  order: (c: string, o: { ascending: boolean }) => Query;
  limit: (n: number) => Promise<{ data: FeedbackRow[] | null; error: { message: string } | null }>;
  update: (v: Record<string, unknown>) => { eq: (c: string, v: string) => Promise<{ error: { message: string } | null }> };
}
// A tabela é nova e ainda não está nos tipos gerados do Supabase.
const table = () => (supabase as unknown as { from: (t: string) => Query }).from("content_feedback");

/** Avisos de erro e avaliações dos conteúdos. Quem lê é decidido no banco (só administradores). */
export default function FeedbackAdmin() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, loading: adminLoading } = useAdmin();
  const [rows, setRows] = useState<FeedbackRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [filter, setFilter] = useState<Filter>("open");

  useEffect(() => {
    if (!authLoading && !user) navigate("/auth");
    else if (!adminLoading && !isAdmin && user) navigate("/");
  }, [authLoading, adminLoading, user, isAdmin, navigate]);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await table().select("*").order("created_at", { ascending: false }).limit(500);
    setMissing(!!error && /content_feedback|relation|schema cache/i.test(error.message));
    setRows(data ?? []);
    setLoading(false);
  }, []);

  useEffect(() => { if (isAdmin) void load(); }, [isAdmin, load]);

  const setStatus = async (id: string, status: "open" | "resolved") => {
    const { error } = await table().update({ status }).eq("id", id);
    if (error) {
      toast({ title: "Não deu para salvar", description: error.message, variant: "destructive" });
      return;
    }
    setRows((r) => r.map((x) => (x.id === id ? { ...x, status } : x)));
  };

  const summary = useMemo(() => feedbackSummary(rows), [rows]);
  const shown = rows.filter((r) =>
    filter === "ratings" ? r.kind === "rating" : r.kind === "report" && r.status === filter,
  );

  if (adminLoading || !isAdmin) {
    return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO title="Avisos e avaliações — Admin" description="Avisos de erro e avaliações dos conteúdos" path="/feedback-admin" noindex />
      <div className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <button type="button" onClick={() => navigate("/admin")} className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" />Painel admin
        </button>
        <h1 className="text-2xl font-extrabold">Avisos e avaliações</h1>
        <p className="mt-1 text-sm text-muted-foreground">O que os alunos acharam dos conteúdos gerados e os erros que eles avisaram.</p>

        {missing ? (
          <p className="mt-6 rounded-xl border border-border p-4 text-sm">
            A tabela ainda não existe no banco. Rode a migração <code>20261221120000_content_feedback.sql</code> no editor SQL do Lovable.
          </p>
        ) : (
          <>
            <dl className="mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border p-4">
                <dt className="text-xs text-muted-foreground">Avaliações</dt>
                <dd className="text-2xl font-bold">{summary.ratings}</dd>
              </div>
              <div className="rounded-xl border border-border p-4">
                <dt className="text-xs text-muted-foreground">Disseram que ajudou</dt>
                <dd className="text-2xl font-bold">{summary.helpfulPct === null ? "—" : `${summary.helpfulPct}%`}</dd>
              </div>
              <div className="rounded-xl border border-border p-4">
                <dt className="text-xs text-muted-foreground">Avisos abertos</dt>
                <dd className="text-2xl font-bold">{summary.openReports}</dd>
              </div>
            </dl>
            <p className="mt-2 text-xs text-muted-foreground">Últimos 500 envios.</p>

            <div className="mt-6 flex flex-wrap gap-2" role="tablist">
              {([["open", "Avisos abertos"], ["resolved", "Resolvidos"], ["ratings", "Avaliações"]] as [Filter, string][]).map(([k, label]) => (
                <Button key={k} size="sm" variant={filter === k ? "default" : "outline"} className="rounded-full" role="tab" aria-selected={filter === k} onClick={() => setFilter(k)}>
                  {label}
                </Button>
              ))}
            </div>

            {loading ? (
              <div className="mt-8 flex justify-center"><Loader2 className="h-5 w-5 animate-spin text-primary" /></div>
            ) : shown.length === 0 ? (
              <p className="mt-8 text-center text-sm text-muted-foreground">Nada por aqui.</p>
            ) : (
              <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
                {shown.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-start gap-3 p-4">
                    <span className="mt-0.5">
                      {r.kind === "report" ? <Flag className="h-4 w-4 text-destructive" /> : r.helpful ? <ThumbsUp className="h-4 w-4 text-emerald-500" /> : <ThumbsDown className="h-4 w-4 text-amber-500" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        {r.topic || "Sem tema"} <span className="font-normal text-muted-foreground">· {TOOL_LABEL[r.tool] ?? r.tool}</span>
                      </p>
                      {r.kind === "report" && r.category && <p className="text-xs font-semibold text-muted-foreground">{CATEGORY_LABEL[r.category]}</p>}
                      {r.message && <p className="mt-1 whitespace-pre-wrap break-words text-sm">{r.message}</p>}
                      <p className="mt-1 text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</p>
                    </div>
                    {r.kind === "report" && (
                      r.status === "open" ? (
                        <Button size="sm" variant="outline" className="gap-1.5" onClick={() => void setStatus(r.id, "resolved")}>
                          <CheckCircle2 className="h-4 w-4" />Resolvido
                        </Button>
                      ) : (
                        <Button size="sm" variant="ghost" className="gap-1.5" onClick={() => void setStatus(r.id, "open")}>
                          <RotateCcw className="h-4 w-4" />Reabrir
                        </Button>
                      )
                    )}
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    </div>
  );
}
