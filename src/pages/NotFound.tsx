import { useLocation } from "react-router-dom";
import { useEffect } from "react";
import { SEO } from "@/components/SEO";
import { tx } from "@/i18n/tx";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.warn("404:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-muted">
      <SEO title="Página não encontrada — Learn Buddy" description="A página que você procurou não existe no Learn Buddy." path="/404" />
      <div className="text-center">
        <h1 className="mb-4 text-4xl font-bold">404</h1>
        <p className="mb-4 text-xl text-muted-foreground">{tx("Ops! Essa página não existe.")}</p>
        <a href="/" className="text-primary underline hover:text-primary/90">
          {tx("Voltar para o início")}
        </a>
      </div>
    </div>
  );
};

export default NotFound;
