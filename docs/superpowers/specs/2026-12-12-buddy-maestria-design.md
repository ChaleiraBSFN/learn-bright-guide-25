# Maestria dos Buddys, coleção no servidor e ranking de Buddys — design

## Por quê
O dono do site quer um ranking global de Buddys (raros e maestria). Com a coleção só no aparelho, qualquer aluno falsifica o ranking pelo navegador. Caminho escolhido pelo usuário: **coleção no servidor** (opção 2).

## Objetivos
- Coleção de cada conta guardada no Supabase; o servidor cronometra a sessão, choca o ovo e soma XP e maestria.
- **Trilha de maestria por Buddy** (estilo jogo de coleção): Bronze I–III, Prata I–III, Ouro I–III, Mestre (10 níveis).
- **Ranking de Buddys** no diálogo de ranking: lista **Raros** e lista **Maestria** (top global).
- Coleção acompanha a conta em qualquer aparelho.

## Não objetivos / anti-objetivos
- Nada da coleção dá créditos, plano ou permissões (regra do AGENTS.md).
- Visitantes sem conta continuam com coleção local e não entram no ranking.
- Sem bônus de maestria por missão: missões são locais e não dá para conferir no servidor (mudança em relação à proposta, por ser falsificável).

## Regras
- **Sessão:** `buddy_session_start()` abre uma sessão (fecha as abertas). `buddy_session_finish(id, minutos, acertos, materia)` conta `min(minutos, minutos de relógio desde o início − já contados)`, até 240 por sessão; pode ser chamada de novo ao estender ("Mais 10 minutos") e só choca de novo se subir de ovo.
- **Ovo:** mesma tabela de chances, peso, "escape" dos raríssimos, limite de 3 cópias e Pro (via `is_buddy`) que o app já usa, portados para SQL.
- **Maestria:** pontos do companheiro ativo = minutos contados + 2 × acertos (acertos limitados aos minutos contados). Total por raridade: comum 600, raro 900, épico 1400, lendário 2000, supremo 2400. Níveis em 3%, 7%, 12%, 20%, 29%, 39%, 50%, 62%, 80%, 100% do total.
- **Prêmios (só cosméticos ou do jogo de estudo):** títulos (Amigo/Parceiro/Treinador/Mestre de {nome}), emblema e molduras bronze/prata/ouro, +1% XP (Prata I) e +3% XP total (Ouro I) com aquele Buddy, aura de Mestre e selo **Maestria completa**.
- **Ranking Raros:** comum 1, raro 3, épico 8, lendário 20, supremo 50 por cópia chocada no servidor; Brilhante vale o dobro. Buddys importados do aparelho aparecem na coleção mas **não pontuam**.
- **Ranking Maestria:** nº de Buddys com maestria completa, depois total de pontos.
- **Importação:** uma única vez por conta, validada (espécies conhecidas, ≤3 cópias, Pro só se assinante).
- Leitura da própria coleção via RLS; escrita só pelas funções. Rankings por funções `SECURITY DEFINER` que expõem só nome público e números.

## Partes
- Migração SQL: tabelas `buddy_species`, `buddy_profiles`, `buddy_owned`, `buddy_sessions`; funções de sessão, ovo, ativo, brilhante, admin, importação e rankings.
- App: `src/lib/buddyMastery.ts` (trilha), `src/lib/buddysServer.ts` (servidor + cache local), `useBuddys` sincroniza, `StudySession` usa a sessão do servidor, galeria com trilha, ranking com aba Buddys, painel admin pelo servidor.
- AGENTS.md: regra da coleção atualizada.
