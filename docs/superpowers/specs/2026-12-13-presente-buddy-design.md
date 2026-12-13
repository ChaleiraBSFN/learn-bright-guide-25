# Presente de Buddy para todos — design

## Intenção
O admin marca um dia em que todo mundo com conta pode resgatar um Buddy de presente. Até lá um
anúncio avisa a data. Serve para movimentar a comunidade e trazer gente para criar conta.

## Regras (decididas com o usuário)
- **Só no dia marcado.** Qualquer conta pode resgatar naquele dia, inclusive quem criar a conta no
  próprio dia. No dia seguinte o resgate acaba. O anúncio diz isso claramente
  ("só no dia 20/12; depois acaba").
- **Dia = dia do calendário no horário de Brasília** (`America/Sao_Paulo`), decidido pelo servidor.
- **Um resgate por conta por campanha**, garantido no servidor (chave única).
- **Tipo do presente** (escolha do admin):
  - *Surpresa*: cada pessoa recebe um Buddy sorteado de um ovo escolhido (Pingo … Supremo), com as
    chances desse ovo;
  - *Escolhido*: um Buddy específico; o admin decide se ele aparece no anúncio ou fica escondido
    até o resgate.
- Opção de **Brilhante garantido**. Mensagem opcional do admin no anúncio.
- **Não pontua no ranking** (`ranked = false`), como o choco do admin.
- **Constelação (Pro) fica fora** do presente: o admin não pode escolher, e o sorteio usa `_pro = false`.
- **Limite de 3 cópias** segue valendo: quem já tem 3 cópias ganha o XP da repetida.
- Uma campanha ativa por vez; o admin pode cancelar antes do dia.
- O presente nunca dá créditos, plano ou permissões (regra do projeto).

## Abordagens consideradas
1. **Resgate no dia, decidido pelo servidor (escolhida).** Função `claim` confere a data e a chave
   única; sem agendador. Simples e funciona sem `pg_cron`, que o projeto não usa.
2. Entrega em massa por tarefa agendada: exigiria `pg_cron`/agendador indisponível e entregaria a
   quem nunca abre o site, contrariando o "resgatar no dia".
3. Entrega só no aparelho: não respeita a regra de coleção no servidor.

## Como o usuário encontra
- **Antes do dia:** banner suave na página inicial (todos, logado ou não): "🎁 Dia 20/12 quem tiver
  conta resgata um Buddy de presente! Só nesse dia." + contagem; sem login, botão "Criar conta".
- **No dia:** banner vira "Seu presente chegou! Resgate hoje, amanhã acaba." com botão
  "Resgatar meu Buddy" → animação de choco "Presente da equipe Learn Buddy" → vai para a coleção.
  Já resgatado: "Presente resgatado ✓". Sem login: "Crie sua conta e resgate hoje".
- **Depois do dia:** o banner some.

## Peças
- Migração: tabela `buddy_gift_campaigns` (data, tipo, ovo, espécie, mostrar espécie, brilhante,
  mensagem, cancelada) e `buddy_gift_claims` (campanha, usuário, único). RLS: só funções.
- Funções (`SECURITY DEFINER`): `buddy_gift_admin_save/cancel/list` (só admin via `has_role`),
  `get_buddy_gift()` público (anúncio sem expor espécie escondida; para logado diz se já resgatou),
  `buddy_gift_claim()` (logado, só no dia, uma vez; usa `buddy_hatch_into`).
- Painel: bloco "Presente para todos" na aba Buddys (`AdminBuddyHatcher`).
- Site: componente de banner na home + diálogo de revelação; textos nos 8 idiomas.

## Fica com quem constrói
Visual exato do banner e da revelação, reaproveitando os componentes de Buddy existentes.
