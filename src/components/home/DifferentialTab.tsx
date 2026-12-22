import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, Crown, Minus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { tx } from "@/i18n/tx";
import { usePlanPrice } from "@/hooks/usePlanPrice";

// Só recursos que existem no site. A comparação é com o jeito comum de estudar
// usando um chat de IA, sem citar outras empresas nem números que não temos.
const ROWS: { other: string; buddy: string }[] = [
  {
    other: "Você precisa saber o que perguntar.",
    buddy: "Você digita só o tema e recebe a lousa, o resumo, os exercícios e o mapa visual prontos.",
  },
  {
    other: "A explicação vem em texto corrido.",
    buddy: "Na lousa, a conta aparece desenhada passo a passo, com pouco texto e a solução em destaque.",
  },
  {
    other: "Você só lê a fórmula.",
    buddy: "Você mexe nos valores e vê o gráfico ou o desenho mudar na hora, em temas de matemática e física.",
  },
  {
    other: "Se quiser assistir, precisa procurar um vídeo.",
    buddy: "Cada estudo tem uma videoaula animada, com narração e legenda, feita com o seu tema.",
  },
  {
    other: "Não sabe quando é a sua prova.",
    buddy: "No calendário de provas você marca data e temas e recebe lembretes para estudar, só em dias de semana.",
  },
  {
    other: "Responde igual para todo mundo.",
    buddy: "Pergunta seu ano, seu objetivo e como você aprende, e adapta a tela e as explicações.",
  },
  {
    other: "A conversa acaba e o estudo se perde.",
    buddy: "Histórico, plano de estudos e revisão do dia mostram o que estudar em seguida.",
  },
  {
    other: "Você não sabe se aprendeu de verdade.",
    buddy: "Exercícios com correção explicada mostram onde você errou e por quê.",
  },
  {
    other: "Estudar sozinho cansa rápido.",
    buddy: "Sequência de dias, trilha, ranking e Buddys colecionáveis deixam o estudo divertido.",
  },
  {
    other: "Serve para tudo, menos para organizar seus estudos.",
    buddy: "Feita para estudar: rotina com cronômetro, estudo por foto, grupos e salas de aula para professores.",
  },
];

const EXTRAS = [
  "Explicações no seu nível, do fundamental ao vestibular, que se ajustam às suas notas nos exercícios.",
  "Trilha de conquistas em mapa, para ver até onde você chegou.",
  "Botão para avaliar e avisar quando algo no conteúdo estiver errado.",
  "Site em 9 idiomas.",
  "Funciona no celular e tem app para PC.",
];

/** Aba "Diferencial": por que usar a Learn Buddy em vez de um chat de IA comum. */
export function DifferentialTab({ onStart }: { onStart: () => void }) {
  const navigate = useNavigate();
  const { price } = usePlanPrice();
  return (
    <section aria-labelledby="differential-title" className="space-y-8 pb-8">
      <header className="max-w-2xl space-y-2">
        <h2 id="differential-title" className="font-display text-2xl font-extrabold sm:text-3xl">
          {tx("Por que usar a Learn Buddy?")}
        </h2>
        <p className="text-muted-foreground">
          {tx("A Learn Buddy não é só um chat de IA: ela organiza o seu estudo do começo ao fim, sem você precisar escrever pedidos complicados.")}
        </p>
      </header>

      <div className="overflow-hidden rounded-2xl border border-border">
        <div className="hidden grid-cols-2 border-b border-border bg-muted/50 text-sm font-semibold sm:grid">
          <p className="px-4 py-3 text-muted-foreground">{tx("Chat de IA comum")}</p>
          <p className="px-4 py-3 text-primary">Learn Buddy</p>
        </div>
        <ul className="divide-y divide-border">
          {ROWS.map((row) => (
            <li key={row.buddy} className="grid gap-2 p-4 sm:grid-cols-2 sm:gap-0 sm:p-0">
              <p className="flex gap-2 text-sm text-muted-foreground sm:px-4 sm:py-3">
                <Minus className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span><span className="sr-only">{tx("Chat de IA comum")}: </span>{tx(row.other)}</span>
              </p>
              <p className="flex gap-2 text-sm font-medium sm:px-4 sm:py-3">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span><span className="sr-only">Learn Buddy: </span>{tx(row.buddy)}</span>
              </p>
            </li>
          ))}
        </ul>
      </div>

      <div className="space-y-3">
        <h3 className="font-display text-lg font-bold">{tx("E ainda")}</h3>
        <ul className="space-y-2">
          {EXTRAS.map((item) => (
            <li key={item} className="flex gap-2 text-sm">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              {tx(item)}
            </li>
          ))}
          <li className="flex gap-2 text-sm">
            <Crown className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden="true" />
            {tx("Comece grátis. Quando quiser mais ferramentas, o Pro custa {preco}/mês.").replace("{preco}", price)}
          </li>
        </ul>
      </div>

      <div className="flex flex-wrap gap-3">
        <Button size="lg" onClick={onStart} className="gap-2">
          {tx("Começar a estudar")} <ArrowRight className="h-4 w-4" />
        </Button>
        <Button size="lg" variant="outline" onClick={() => navigate("/pro")} className="gap-2">
          <Crown className="h-4 w-4" /> {tx("Conhecer o Pro")}
        </Button>
      </div>
    </section>
  );
}
