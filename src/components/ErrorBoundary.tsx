import { Component, type ErrorInfo, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { tx } from "@/i18n/tx";

interface Props {
  children: ReactNode;
  /** "page": tela inteira com botão de recarregar. "part": aviso curto no lugar só da parte que falhou. */
  scope?: "page" | "part";
  /** Mudou o conteúdo ou a rota: tenta mostrar de novo. */
  resetKey?: unknown;
}

/** Impede que o erro de um componente apague a página inteira. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error: Error, info: ErrorInfo) { console.error("Erro ao mostrar a tela:", error, info.componentStack); }

  componentDidUpdate(prev: Props) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  render() {
    if (!this.state.failed) return this.props.children;
    if (this.props.scope === "part") {
      return <p role="status" className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">{tx("Não foi possível mostrar esta parte do material.")}</p>;
    }
    return (
      <div role="alert" className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-6 text-center">
        <h1 className="font-display text-xl font-bold text-foreground">{tx("Algo deu errado nesta tela")}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{tx("Recarregue a página para continuar. O que está salvo no seu histórico não foi perdido.")}</p>
        <button type="button" onClick={() => window.location.reload()} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition active:scale-95">
          <RefreshCw className="h-4 w-4" />{tx("Recarregar página")}
        </button>
      </div>
    );
  }
}
