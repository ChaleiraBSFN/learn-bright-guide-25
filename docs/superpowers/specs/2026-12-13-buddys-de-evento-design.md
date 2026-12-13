# Buddys de evento — design

## Intenção

Uma família nova e especial de Buddys ligados a datas do ano (Natal, Ano Novo, Carnaval, Páscoa, Festa Junina,
Dia das Crianças, Halloween e o aniversário do Learn Buddy). Eles têm que ser os mais caprichados da coleção
("muito especiais"). Quem estuda na época do evento tem chance de chocar o Buddy daquele evento; o admin também
pode dar qualquer um de presente quando quiser (opção C, escolhida pelo usuário em 13/12/2026).

Por quê: dar um motivo para voltar a estudar em cada época do ano e algo raro para colecionar.

## Objetivos

- 8 Buddys de evento, família própria "Evento", com arte elaborada (acessórios próprios, aura animada própria e
  moldura dourada "Evento" na coleção).
- Na época de cada evento (horário de Brasília), cada ovo chocado estudando tem chance extra de vir o Buddy daquele evento.
- O admin pode chocar (teste) e presentear qualquer Buddy de evento a qualquer hora; o seletor do presente já mostra a
  arte de cada Buddy agrupada por família.
- Na coleção, uma seção "Eventos": os que a pessoa tem aparecem normais; os que faltam aparecem como silhueta com
  "Disponível agora até dd/mm" ou "Volta em dd/mm".
- Na página inicial, durante um evento, um anúncio "Evento de Natal: Buddy especial até 25/12".

## Não objetivos / anti-objetivos

- Buddys de evento nunca dão créditos, plano ou permissões (regra do AGENTS.md); benefícios só no jogo local, pela raridade.
- Não são exclusivos do Pro e não mudam as chances de quem é Pro.
- Não entram nos sorteios normais (fora da época) nem no presente "Surpresa".
- O Ovo Supremo continua garantindo um Supremo: ele nunca troca por um Buddy de evento.
- O relógio do aparelho nunca decide um choco de conta logada: o servidor decide a época.

## Regras

| Evento | Buddy | Época (inclusiva, Brasília) |
|---|---|---|
| Ano Novo | Fogueto | 26/12 a 06/01 |
| Carnaval | Confetino | sábado de Carnaval a Quarta de Cinzas (Páscoa − 50 a Páscoa − 46) |
| Aniversário do Learn Buddy | Bolinho | 22/03 a 28/03 (o projeto começou em 25/03/2026) |
| Páscoa | Pascoalino | Domingo de Ramos à segunda depois da Páscoa (Páscoa − 7 a Páscoa + 1) |
| Festa Junina | Caipirito | 01/06 a 30/06 |
| Dia das Crianças | Pirulito | 05/10 a 12/10 |
| Halloween | Abóboro | 24/10 a 01/11 |
| Natal | Noelino | 01/12 a 25/12 |

- Duas épocas podem coincidir (aniversário e Páscoa em alguns anos): valem as duas.
- Chance extra por ovo, só na época: Pingo 5%, Broto 8%, Estrela 12%, Cometa 16%, Coroa 20%, Supremo 0%.
  Quando a chance acerta, sai um Buddy de evento ativo que ainda não tem 3 cópias (sorteio entre os ativos);
  se todos os ativos já têm 3 cópias, o ovo segue o sorteio normal.
- Raridade dos Buddys de evento: Lendário (benefícios e pontos de ranking de lendário). Contam no ranking quando chocados
  estudando; recebidos de presente não contam (regra do presente que já existe). Brilhante segue a regra de sempre.
- Visitantes sem conta: a mesma regra na coleção do aparelho, usando a data de Brasília.

## Abordagens consideradas

- A) Só na época do evento — perde quem não estudou na época; não deixa o admin presentear.
- B) Só pelo presente do admin — depende do admin lembrar; nada acontece sozinho.
- **C) Época do evento + presente (escolhida)** — acontece sozinho e o admin ainda pode dar quando quiser.

## Como fica (decisões tomadas)

- Família `evento` em `FAMILIES`/`SPECIES` e na tabela `buddy_species` (rarity `lendario`, weight 1, pro false).
  O sorteio normal do servidor só percorre as famílias básicas e Constelação, então `evento` já fica fora dele.
- Épocas num módulo puro `src/lib/buddyEvents.ts` (testável com `node --test`), espelhado em SQL numa migração nova
  (`buddy_easter(ano)`, `buddy_active_event_species(dia)`, chance por ovo); `buddy_session_finish` passa a rolar a
  chance de evento antes do sorteio normal. A data é `now() AT TIME ZONE 'America/Sao_Paulo'`.
- Arte: 8 acessórios novos no `BuddyArt` (gorro e cachecol de Natal; chapéu de festa e fogos; máscara e confete;
  orelhas de coelho e ovo pintado; chapéu de palha e bandeirinhas; balões; chapéu de bruxa e abóbora; bolo e coroa),
  cada um com aura animada própria (neve, faíscas, confete, pétalas, bandeirinhas, balões, morceguinhos, velinhas),
  parada quando `still` ou com `prefers-reduced-motion`, e moldura dourada "Evento" nos cartões da coleção.
- Textos novos nos 8 idiomas.
- A migração nova precisa ser aplicada no Lovable depois das duas que já estão pendentes.

## Deixado para quem implementa

- O desenho exato de cada acessório e partícula (no estilo do SVG atual, 120×120).
- Os textos de descrição de cada Buddy (curtos, no tom dos atuais).
- Onde exatamente o anúncio do evento fica na home (perto do anúncio do presente).
