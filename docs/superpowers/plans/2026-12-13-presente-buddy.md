# Presente de Buddy para todos — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O admin marca um dia; nesse dia (horário de Brasília) qualquer conta resgata um Buddy de presente uma vez; antes do dia um anúncio avisa, e no dia seguinte acaba.

**Architecture:** Duas tabelas e funções `SECURITY DEFINER` numa migração nova decidem tudo no servidor (data, um resgate por conta, sorteio pelo `buddy_pick_species`/`buddy_hatch_into` existentes, sem ranking). O site lê o anúncio por uma função pública, mostra um banner na home e chama a função de resgate; o painel admin cria/cancela a campanha.

**Tech Stack:** Supabase Postgres (plpgsql), React + TS + Tailwind + framer-motion, i18n `tx()`.

**Spec:** `docs/superpowers/specs/2026-12-13-presente-buddy-design.md`

## Global Constraints
- Dia do presente = dia do calendário em `America/Sao_Paulo`, calculado no servidor (`(now() AT TIME ZONE 'America/Sao_Paulo')::date`).
- Resgate só quando `gift_day = hoje`; antes ou depois → recusa. Um resgate por conta por campanha (chave primária `(campaign_id, user_id)`).
- Presente nunca pontua no ranking (`_ranked = false`) e nunca dá créditos, plano ou permissões.
- Constelação/espécies `pro = true` fora do presente: admin não pode escolher; sorteio usa `_pro = false`.
- Autorização de admin só no servidor via `has_role(uid, 'admin')`; nada de e-mail fixo.
- Espécie escondida (`reveal_species = false`) nunca sai na função pública.
- Textos novos com `tx()` e traduzidos nos 8 idiomas (`src/i18n/locales/{en,es,fr,de,it,ja,ru,zh}.json`, namespace `tx`).
- Não adicionar dependências.

## Review Focus
1. Resgate às 23:59 / 00:01 de Brasília com o navegador em outro fuso: o servidor decide; o banner usa o `today` que o servidor devolve, não o relógio do aparelho.
2. Dois cliques rápidos em "Resgatar": só um Buddy (insert da chave antes de chocar; segundo clique devolve `already`).
3. Usuário que já tem 3 cópias do Buddy escolhido: recebe o XP da repetida, resgate conta como feito.
4. Admin salva campanha com data no passado ou espécie Pro: servidor recusa com mensagem.
5. Sem login no dia: banner mostra "Crie sua conta e resgate hoje", sem chamar o resgate.

---

### Task 1: Migração do presente

**Files:**
- Create: `supabase/migrations/20261213120000_buddy_gift.sql`

**Interfaces:**
- Produces (RPC):
  - `get_buddy_gift() → jsonb | null` (anon e authenticated): `{id, day:'YYYY-MM-DD', today:'YYYY-MM-DD', kind:'surpresa'|'escolhido', tier, species:text|null, shiny:boolean, message:text|null, claimed:boolean, claimedSpecies:text|null}`; campanha = a não cancelada com `gift_day >= hoje`, menor data.
  - `buddy_gift_claim() → jsonb` (authenticated): `{hatched:{species,isNew,shiny,copies}|null, already:boolean, maxed:boolean, state:<buddy_state_json>}`; erro `no_gift_today` fora do dia.
  - `buddy_gift_admin_save(_day date, _kind text, _tier text, _species text, _reveal boolean, _shiny boolean, _message text) → jsonb` (admin): cancela outras futuras e cria; erros `forbidden`, `past_day`, `bad_tier`, `bad_species`.
  - `buddy_gift_admin_cancel(_id uuid) → void` (admin).
  - `buddy_gift_admin_list() → jsonb` (admin): últimas 10 com `claims` (contagem).

- [ ] **Step 1:** Tabelas `buddy_gift_campaigns(id uuid pk default gen_random_uuid(), gift_day date not null, kind text check in ('surpresa','escolhido'), tier text not null default 'estrela', species_id text references buddy_species(id), reveal_species boolean default false, shiny boolean default false, message text check (char_length(message) <= 200), canceled boolean default false, created_by uuid, created_at timestamptz default now())` e `buddy_gift_claims(campaign_id uuid references buddy_gift_campaigns on delete cascade, user_id uuid not null, species_id text, shiny boolean default false, claimed_at timestamptz default now(), primary key (campaign_id, user_id))`. RLS ligado, sem políticas.
- [ ] **Step 2:** `buddy_today_br() returns date` (interna, revoke de PUBLIC/anon/authenticated) e as 5 funções acima. Resgate: garante `buddy_profiles`; `INSERT ... ON CONFLICT DO NOTHING RETURNING` na claims; se não inseriu → `already:true` com a claim existente; escolhido → `species_id` (se já tem 3 cópias, `buddy_hatch_into` só soma XP); surpresa → `buddy_pick_species(uid, NULL, tier, false)`; `NULL` → `maxed:true`; choca com `buddy_hatch_into(uid, sp, tier, CASE WHEN shiny THEN 1.01 ELSE buddy_shiny_chance(uid,false) END, false)` e grava espécie/brilhante na claim.
- [ ] **Step 3:** `REVOKE ALL ... FROM PUBLIC`; `GRANT EXECUTE` de `get_buddy_gift` para `anon, authenticated`; das demais públicas para `authenticated`.
- [ ] **Step 4: Verificar** relendo contra a Review Focus 1–4 (não há banco local); `git diff --check`.
- [ ] **Step 5: Commit** `feat(presente): migração do presente de Buddy`.

### Task 2: Regras de data no site + chamadas

**Files:**
- Create: `src/lib/buddyGiftDay.ts`, `src/lib/buddyGiftDay.test.ts`
- Modify: `src/lib/buddysServer.ts`

**Interfaces:**
- Produces:
  - `giftPhase(day: string, today: string): "before" | "today" | "after"`
  - `daysUntil(day: string, today: string): number` (dias de calendário, ≥ 0 antes)
  - `formatGiftDay(day: string, locale: string): string` (ex.: "sábado, 20/12" em pt-BR; usa `Intl` com `timeZone: "UTC"` sobre `YYYY-MM-DD`)
  - Em `buddysServer.ts`: `interface GiftInfo` (campos do `get_buddy_gift`), `loadGift(): Promise<GiftInfo | null>`, `claimGift(uid: string): Promise<{ result: StudyResult | null; already: boolean; maxed: boolean }>` (aplica `state` com `apply`), `adminListGifts()`, `adminSaveGift(input)`, `adminCancelGift(id: string)`.

- [ ] **Step 1: Teste (node:test, roda com `node --test`)**

```ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { giftPhase, daysUntil } from "./buddyGiftDay.ts";
test("fases", () => {
  assert.equal(giftPhase("2026-12-20", "2026-12-19"), "before");
  assert.equal(giftPhase("2026-12-20", "2026-12-20"), "today");
  assert.equal(giftPhase("2026-12-20", "2026-12-21"), "after");
});
test("dias até", () => {
  assert.equal(daysUntil("2026-12-20", "2026-12-13"), 7);
  assert.equal(daysUntil("2027-01-01", "2026-12-31"), 1);
  assert.equal(daysUntil("2026-12-20", "2026-12-20"), 0);
});
```
- [ ] **Step 2:** `node --test src/lib/buddyGiftDay.test.ts` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `buddyGiftDay.ts` (sem imports de alias) e as funções em `buddysServer.ts`.
- [ ] **Step 4:** `node --test src/lib/buddyGiftDay.test.ts` → PASS; `npx tsc --noEmit -p tsconfig.app.json` sem erros.
- [ ] **Step 5: Commit** `feat(presente): datas do presente e chamadas ao servidor`.

### Task 3: Banner e resgate na home

**Files:**
- Create: `src/components/buddys/BuddyGiftBanner.tsx`
- Modify: `src/pages/Index.tsx` (montar logo após `EngineNoticeBanner`, nos dois modos da home)

**Interfaces:**
- Consumes: `loadGift`, `claimGift`, `giftPhase`, `daysUntil`, `formatGiftDay`, `BuddyArt`/`EggArt`.
- Produces: `BuddyGiftBanner()` (busca e decide) e `BuddyGiftBannerView(props: { gift: GiftInfo; loggedIn: boolean; claiming: boolean; onClaim(): void; onSignup(): void })` (só visual, para conferir estados).

- [ ] **Step 1:** Estados do banner (cópia fixa, `tx()`):
  - antes: "🎁 {dia}: quem tiver conta resgata um Buddy de presente!" + "Só nesse dia — no dia seguinte acaba." + "Faltam {n} dias" (`n=1` → "Falta 1 dia"); espécie mostrada só se `species` veio; sem login, botão "Criar conta".
  - hoje: "Seu presente chegou! Resgate hoje — amanhã acaba." + botão "Resgatar meu Buddy"; sem login "Crie sua conta e resgate hoje"; já resgatado "Presente resgatado ✓".
  - depois / `null`: nada.
- [ ] **Step 2:** Revelação ao resgatar: diálogo com o ovo do `tier` → Buddy (`BuddyArt`, brilhante se veio), "Presente da equipe Learn Buddy", mensagem do admin, botão "Ver na coleção" (`/buddys`). `maxed` → "Você já tem todos os Buddys desse ovo!".
- [ ] **Step 3: Verificar** numa rota temporária renderizando `BuddyGiftBannerView` nos 6 estados (antes logado/deslogado, hoje logado/deslogado/resgatado, espécie escondida) em 1440 e 375 px; remover a rota.
- [ ] **Step 4: Commit** `feat(presente): anúncio e resgate do presente na home`.

### Task 4: Painel admin

**Files:**
- Create: `src/components/admin/AdminBuddyGift.tsx`
- Modify: `src/components/admin/AdminBuddyHatcher.tsx` (renderizar no topo)

**Interfaces:**
- Consumes: `adminListGifts`, `adminSaveGift`, `adminCancelGift`, `TIERS`, `SPECIES`.

- [ ] **Step 1:** Bloco "Presente para todos": data (mínimo = hoje), Surpresa/Escolhido, ovo (6 opções de `TIERS`), espécie (lista sem `pro`) + "Mostrar no anúncio", "Brilhante garantido", mensagem (≤ 200), "Agendar presente"; lista das campanhas com status (agendada/hoje/encerrada/cancelada), resgates e "Cancelar". Aviso: "Ao agendar, a campanha anterior ainda não realizada é cancelada."
- [ ] **Step 2: Verificar** `npx tsc`, eslint dos arquivos, layout no navegador (as chamadas falham sem a migração; mostrar o erro do servidor em toast).
- [ ] **Step 3: Commit** `feat(presente): bloco do presente no painel admin`.

### Task 5: Traduções e fechamento

**Files:** `src/i18n/locales/*.json`

- [ ] **Step 1:** Adicionar todas as cópias novas das Tasks 3–4 nos 8 idiomas (só chaves ausentes).
- [ ] **Step 2:** `npx tsc --noEmit -p tsconfig.app.json`, `npx eslint` nos arquivos tocados, `npx vite build`, `node --test src/lib/buddyGiftDay.test.ts` → tudo verde.
- [ ] **Step 3: Commit** `feat(presente): traduções`.
