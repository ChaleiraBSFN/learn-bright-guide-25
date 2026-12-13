# Celular com cara de app de chat — desenho

## Por quê
O usuário sente que o app do celular (site em telas até 767px e o app Android que o embrulha)
não está tão bom quanto apps de chat modernos. Pediu uma reformulação só do celular, sem perder recursos.
O desktop não muda.

## Objetivos
- Tela de estudo/conversa limpa, ocupando a tela toda.
- Campo de envio fixo embaixo, arredondado, com botões discretos.
- Histórico e navegação numa gaveta lateral aberta pelo ícone ☰ no topo.
- Cabeçalho mínimo: ☰, título e um botão de novo estudo/nova conversa.
- Poucas bordas e cartões, tipografia confortável.

## Não-objetivos / anti-objetivos
- Mudar o desktop (≥ 768px).
- Copiar marca, logo, nomes ou textos de outro app.
- Esconder qualquer recurso que hoje é alcançável no celular.

## Abordagens consideradas
1. **Gaveta substitui a barra de ações no celular** (escolhida pelo usuário): embaixo fica só o campo de envio;
   tudo da barra (Trilha, Buddys, Créditos, Chat, Ranking, Comunidade, Salas, App) vai para a gaveta,
   junto com rotina, Pro, conta, configurações, sala de aula e admin. A regra do AGENTS.md sobre o dock
   no celular é atualizada.
2. Manter a barra recolhida acima do campo: preserva a regra, mas a parte de baixo fica cheia.

## Desenho
- `useIsMobile` passa a calcular o valor já no primeiro render (sem piscar o layout do PC no celular).
- `src/components/mobile/MobileTopBar`: ☰ · título · ✎ (novo), com área segura do Android.
- `src/components/mobile/MobileDrawer`: gaveta à esquerda com
  - novo estudo, Chat Buddy, exercícios, roteiro, rotina, "seu dia", histórico, conta;
  - Buddys, Pro, Plano Buddy, comunidade, salas, sala de aula, trilha, ranking, créditos, baixar app;
  - recentes (últimos itens do histórico da conta: estudo, exercícios, roteiro, conversa);
  - rodapé com perfil, créditos, idioma, ajuda, configurações, admin (se admin), sair/entrar e links legais.
  - Os diálogos de trilha, ranking, loja e salas continuam em `FloatingActions` (com as mesmas travas do
    painel admin), abertos por eventos de janela; no celular o `FloatingActions` da home e do chat não
    desenha o dock.
- `src/components/mobile/MobileComposer`: campo fixo embaixo com modos Estudar / Exercícios / Roteiro /
  Perguntar, sugestões quando vazio, e "+" que abre o formulário completo do modo atual (nível, foto,
  matéria, prova etc.) numa folha de baixo.
- Home no celular: avisos do servidor no topo, saudação centralizada e o campo embaixo. "Seu dia"
  (progresso, revisão, modo prova, créditos por anúncio, Buddys, atalhos, banners, Pro) abre numa folha.
- Estudo/exercício/roteiro no celular: o mesmo conteúdo, largura total, topo mínimo com o tema como título.
- Chat Buddy no celular: mesmo topo e gaveta; estado vazio limpo; respostas sem balão.

## Fica para o construtor
Ajustes finos de espaçamento e tipografia, nomes de componentes internos.
