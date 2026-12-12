# Maestria dos Buddys Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Coleção de Buddys no servidor, trilha de maestria por Buddy e ranking global de Buddys (raros e maestria).

**Architecture:** Uma migração Supabase guarda a coleção e porta o sorteio de ovos para PL/pgSQL; o app lê a coleção do servidor, guarda uma cópia local para abrir rápido e chama funções RPC para sessão, ovo, troca de companheiro e rankings.

**Tech Stack:** Supabase Postgres (PL/pgSQL, RLS), React + TS, PGlite para testar o SQL localmente.

**Spec:** `docs/superpowers/specs/2026-12-12-buddy-maestria-design.md`

## Global Constraints
- A coleção nunca concede créditos, planos ou permissões; Pro vem de `public.is_buddy(uid)`.
- Escrita só por funções `SECURITY DEFINER` com `auth.uid()`; tabelas com RLS de leitura do próprio dono.
- Totais de maestria: comum 600, raro 900, épico 1400, lendário 2000, supremo 2400; níveis em 3/7/12/20/29/39/50/62/80/100%.
- Pontos raros: 1/3/8/20/50; Brilhante ×2; importados não pontuam.
- Todo texto novo em pt via `tx()` e traduzido nos 8 idiomas.

## Review Focus
- Duas abas iniciando sessões: só a última sessão aberta conta.
- Estender a sessão: minutos não contam duas vezes e o ovo só repete se subir de ovo.
- Relógio do aparelho adiantado: o servidor limita pelo tempo real desde o início.
- Sem internet ao terminar: a sessão local mostra o resultado mesmo assim (sem ranking) e avisa.
- Conta nova com coleção local antiga: importa uma vez, sem pontuar no ranking.

---

### Task 1: Migração SQL + testes em PGlite
**Files:** Create `supabase/migrations/20261212150000_buddy_server_mastery.sql`; Test `scratchpad/test-buddy-sql.mjs` (PGlite, stub de `auth.uid()`, `is_buddy`, `has_role`, `profiles`).
- [ ] Teste: start→finish com 30 min choca ovo Estrela e soma 30+2×acertos de maestria; finish de novo sem tempo novo não conta; sessão antiga após novo start é rejeitada; minutos acima do relógio são cortados; 4º ovo da mesma espécie respeita 3 cópias; ranking raro ignora importados.
- [ ] Implementar tabelas, `buddy_session_start`, `buddy_session_finish`, `buddy_set_active`, `buddy_set_shiny`, `buddy_admin_hatch`, `buddy_import_local`, `get_my_buddys`, `get_buddy_rare_ranking`, `get_buddy_mastery_ranking`.
- [ ] Rodar testes até passar. Commit.

### Task 2: Biblioteca da trilha e do servidor no app
**Files:** Create `src/lib/buddyMastery.ts`, `src/lib/buddysServer.ts`; Modify `src/lib/buddys.ts` (OwnedBuddy ganha `mastery`, `ranked`; perks somam bônus de maestria), `src/hooks/useBuddys.ts`.
- [ ] `masteryOf(sp, points) -> { level 0..10, name, from, to, total, done }`, `MASTERY_LEVELS` com prêmios.
- [ ] `fetchServerBuddys(uid)`, `startServerSession()`, `finishServerSession(id, opts)`, `setActiveServer`, `setShinyServer`, `adminHatchServer`, `importLocalOnce(uid)`; cada um grava o cache local e dispara `BUDDYS_EVENT`.
- [ ] tsc limpo. Commit.

### Task 3: Sessão de estudo pelo servidor
**Files:** Modify `src/pages/StudySession.tsx`, `src/components/admin/AdminBuddyHatcher.tsx`, `src/pages/Buddys.tsx` (trocar companheiro/visual).
- [ ] Conta logada: start chama `startServerSession`; fim chama `finishServerSession`; falha cai no local com aviso. Mostrar "+N de maestria".
- [ ] Testar no navegador com a migração aplicada no PGlite não é possível; validar fluxo anônimo local e tsc/build. Commit.

### Task 4: Trilha de maestria na galeria
**Files:** Create `src/components/buddys/MasteryTrack.tsx`; Modify `src/pages/Buddys.tsx`, `src/components/buddys/BuddyArt.tsx` (moldura/aura opcional).
- [ ] Selo de nível nos cards, barra e botão "Trilha de maestria" no cartão, diálogo com os 10 níveis, prêmios e progresso; aba "Maestria" no guia.
- [ ] Conferir no celular e no computador. Commit.

### Task 5: Ranking de Buddys
**Files:** Modify `src/components/RankingDialog.tsx`.
- [ ] Aba "Buddys" com alternância Raros / Maestria, pódio e lista, desenho do melhor Buddy de cada conta, posição do aluno.
- [ ] Traduções, AGENTS.md, tsc/eslint/build. Commit.
