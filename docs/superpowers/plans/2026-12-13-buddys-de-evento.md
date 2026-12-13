# Buddys de evento Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 8 Buddys de evento (família "Evento") que saem com chance extra na época de cada evento, com arte elaborada, seção própria na coleção e anúncio na home.

**Architecture:** As épocas e o sorteio de evento ficam num módulo puro (`src/lib/buddyEvents.ts`) usado pelo choco local; uma migração espelha as mesmas regras em SQL para o choco das contas. Catálogo em `src/lib/buddys.ts`, arte em `BuddyArt.tsx`, telas em `Buddys.tsx`, `HatchDialog.tsx` e um banner novo na home.

**Tech Stack:** Vite + React + TS + Tailwind; Supabase (plpgsql); testes com `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-13-buddys-de-evento-design.md`

## Global Constraints

- Nunca dar créditos, plano ou permissões; benefícios só no jogo local (AGENTS.md).
- Família `evento`, raridade `lendario`, `pro` false, weight 1. Fora da época não saem no sorteio normal nem no presente Surpresa.
- Chance por ovo: pingo 0.05, broto 0.08, estrela 0.12, cometa 0.16, coroa 0.20, supremo 0.
- Datas no horário de Brasília (`America/Sao_Paulo`); épocas inclusivas conforme a tabela da spec.
- Sem dependências npm novas. Textos novos via `tx()` com tradução nos 8 idiomas.
- Animações param com `still` e com `prefers-reduced-motion`.
- Migração nova roda depois de `20261212150000_buddy_server_mastery.sql` e `20261213120000_buddy_gift.sql`.

## Review Focus

- Épocas que cruzam o ano (Ano Novo 26/12–06/01): 06/01 ainda ativo, 07/01 não. → teste na Task 1.
- Duas épocas ao mesmo tempo (Páscoa e aniversário em 25/03/2027): as duas ativas. → teste na Task 1.
- Todos os Buddys ativos com 3 cópias: o ovo segue o sorteio normal. → teste na Task 1.
- Ovo Supremo durante evento continua Supremo. → teste na Task 1 (chance 0).
- SQL da Páscoa igual ao do TS (sem banco local para rodar): conferir as datas 2026-04-05, 2027-03-28, 2028-04-16 lendo o algoritmo.

---

### Task 1: Épocas e sorteio de evento

**Files:** Create `src/lib/buddyEvents.ts`, Test `src/lib/buddyEvents.test.ts` (sem imports com `@/`).

**Interfaces — Produces:**
- `type EventKey = "ano-novo" | "carnaval" | "aniversario" | "pascoa" | "junina" | "criancas" | "halloween" | "natal"`
- `BUDDY_EVENTS: { key: EventKey; label: string; speciesId: string; color: string }[]` (labels pt: "Ano Novo", "Carnaval", "Aniversário do Learn Buddy", "Páscoa", "Festa Junina", "Dia das Crianças", "Halloween", "Natal"; ids: fogueto, confetino, bolinho, pascoalino, caipirito, pirulito, aboboro, noelino)
- `easterDate(year: number): string` (YYYY-MM-DD, algoritmo de Meeus/Gauss)
- `eventWindow(key: EventKey, year: number): { start: string; end: string }` (Ano Novo: 26/12/year a 06/01/year+1)
- `activeEvents(day: string): BuddyEvent[]` (confere as janelas de `year` e `year - 1`)
- `nextWindow(key: EventKey, day: string): { start: string; end: string; active: boolean }`
- `EVENT_CHANCE: Record<string, number>`
- `rollEventSpecies(counts: Record<string, number>, tierKey: string, day: string, rnd?: () => number): string | null`
- `brasiliaToday(now?: Date): string`

- [ ] Testes: Páscoa 2026-04-05 / 2027-03-28 / 2028-04-16; 2026-12-13 → natal; 2026-12-26 e 2027-01-06 → ano-novo; 2027-01-07 → nenhum; Carnaval 2027 de 02-06 a 02-10; 2027-03-25 → páscoa e aniversário; 2026-11-01 halloween, 11-02 nenhum; `nextWindow("natal","2026-12-26")` = 2027-12-01..2027-12-25 inativo; `rollEventSpecies` com rnd 0 em dia de Natal → "noelino"; com noelino em 3 cópias → null; tier supremo → null; fora da época → null; rnd 0.99 → null.
- [ ] Rodar (`node --test src/lib/buddyEvents.test.ts`) e ver falhar; implementar; ver passar; commit.

### Task 2: Catálogo e choco local

**Files:** Modify `src/lib/buddys.ts`.

- `Family` ganha `"evento"`; `FAMILIES.evento = { label: "Evento", hint: "Só na época de cada evento", color: "#F59E0B" }`.
- `Feature` ganha `"santa" | "fireworks" | "carnival" | "bunny" | "junina" | "balloons" | "witch" | "cake"`; `Species` ganha `event?: EventKey`.
- 8 espécies (`family: "evento"`, `rarity: "lendario"`), cores e descrições no tom das atuais.
- `finishSession`: antes de `pickSpecies`, `rollEventSpecies(counts, tier.key, brasiliaToday())`; se vier id, choca esse.
- [ ] `npx tsc --noEmit -p tsconfig.app.json` limpo; commit.

### Task 3: Migração do servidor

**Files:** Create `supabase/migrations/20261213180000_buddy_events.sql`.

- Insere as 8 espécies (`ON CONFLICT DO UPDATE` como a migração anterior).
- `buddy_easter(_y int) RETURNS date`, `buddy_event_species(_day date) RETURNS text[]`, `buddy_event_chance(_tier text) RETURNS numeric`, `buddy_pick_event(_uid uuid, _tier text) RETURNS text` (sorteia entre ativos com count < 3; null se nada).
- `CREATE OR REPLACE buddy_session_finish` igual ao atual, trocando o sorteio por `COALESCE(buddy_pick_event(uid, tier), buddy_pick_species(uid, _family, tier, is_pro))`. Dia: `(now() AT TIME ZONE 'America/Sao_Paulo')::date`.
- Mesmos REVOKE/GRANT das funções auxiliares atuais.
- [ ] Conferir lendo (sem banco local); commit.

### Task 4: Arte elaborada

**Files:** Modify `src/components/buddys/BuddyArt.tsx`, `src/index.css`.

- Os 8 acessórios em `front`/`behind`; Buddy de evento sempre mostra o acessório (até Filhote) e ganha aura própria animada por evento (neve, fogos, confete, velinhas, pétalas/ovinhos, bandeirinhas, balões, morceguinhos), parada com `still`/reduced motion.
- [ ] Ver todos no navegador (página temporária, removida antes do commit); commit.

### Task 5: Coleção, anúncio e animação

**Files:** Modify `src/pages/Buddys.tsx`, `src/components/buddys/HatchDialog.tsx`, `src/pages/Index.tsx`; Create `src/components/buddys/EventBuddyBanner.tsx`.

- Coleção: seção "Eventos" (antes das famílias), cartões com moldura dourada; detalhe de um que falta: "Disponível agora até dd/mm" ou "Volta em dd/mm" (via `nextWindow`). `FAMILY_ORDER` não inclui `evento`.
- HatchDialog: selo "Buddy de evento · {evento}".
- Home: `EventBuddyBanner` (lazy, ao lado do presente) só durante evento ativo: arte do Buddy + "Evento de {evento}: estude e choque ovos para ter a chance de ganhar o {nome}. Até dd/mm."
- [ ] tsc, eslint dos arquivos, ver no navegador; commit.

### Task 6: Traduções e verificação final

- [ ] Strings novas nos 8 locales (só as que faltam); `node --test` dos testes de lib; `npx vite build`; commit.
