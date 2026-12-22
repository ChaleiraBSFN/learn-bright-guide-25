import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { SEO } from "@/components/SEO";
import { tx } from "@/i18n/tx";

/** "Sobre nós": quem faz a Learn Buddy, como o conteúdo é feito, privacidade (LGPD) e contato. */
export default function About() {
  const { t } = useTranslation();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <SEO
        title="Sobre nós — Learn Buddy"
        description="Quem faz a Learn Buddy, como o conteúdo de estudo é criado com IA, como cuidamos dos seus dados e como falar com a equipe."
        path="/about"
      />
      <div className="max-w-3xl mx-auto px-6 py-12">
        <Link to="/" className="inline-flex items-center gap-2 text-primary font-semibold mb-8 hover:underline">
          {t("header.back")}
        </Link>

        <h1 className="text-3xl md:text-4xl font-extrabold mb-8">{tx("Sobre nós")}</h1>

        <div className="space-y-6">
          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-bold text-primary mb-3">{t("about.whoTitle")}</h2>
            <p className="text-muted-foreground leading-relaxed whitespace-pre-line">{t("about.whoBody")}</p>
            <p className="mt-3 text-muted-foreground leading-relaxed">
              {tx("Nosso objetivo é que cada aluno, do Ensino Fundamental ao ENEM, entenda a matéria no seu ritmo, com explicações adaptadas ao próprio ano escolar.")}
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-bold text-primary mb-3">{tx("Quem faz a Learn Buddy")}</h2>
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx("CEO")}</dt>
                <dd className="font-semibold">Marcelo Macedo</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{tx("Desenvolvimento")}</dt>
                <dd className="font-semibold">{tx("Equipe de Desenvolvimento da Learn Buddy")}</dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-bold text-primary mb-3">{t("about.contentTitle")}</h2>
            <p className="text-muted-foreground leading-relaxed">
              {tx("Cada material é gerado por inteligência artificial a partir do tema que você digita, no nível do seu ano escolar. A IA pode errar: confira em fontes confiáveis o que for importante.")}
            </p>
            <p className="mt-3 text-muted-foreground leading-relaxed">
              {tx("No fim de cada conteúdo você pode dizer se ele ajudou e usar o botão “Encontrou um erro? Avise o Buddy!”. A equipe confere os avisos para melhorar as explicações.")}
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-bold text-primary mb-3">{tx("Seus dados e a LGPD")}</h2>
            <p className="text-muted-foreground leading-relaxed">
              {tx("Guardamos só o necessário para o site funcionar: sua conta, suas preferências de estudo e seu histórico. Você pode pedir acesso, correção ou exclusão dos seus dados pelo e-mail abaixo ou pelas Configurações, como prevê a Lei Geral de Proteção de Dados (LGPD).")}
            </p>
            <p className="mt-3 text-muted-foreground leading-relaxed whitespace-pre-line">{t("about.adsBody")}</p>
            <Link to="/privacy" className="mt-3 inline-block font-semibold text-primary hover:underline">
              {t("footer.privacy", "Política de Privacidade")}
            </Link>
          </section>

          <section className="rounded-2xl border border-border bg-card p-6">
            <h2 className="text-xl font-bold text-primary mb-3">{t("about.contactTitle")}</h2>
            <p className="text-muted-foreground leading-relaxed">{t("about.contactBody")}</p>
            <p className="mt-2 font-medium">learnbuddy12@gmail.com</p>
          </section>
        </div>
      </div>
    </div>
  );
}
