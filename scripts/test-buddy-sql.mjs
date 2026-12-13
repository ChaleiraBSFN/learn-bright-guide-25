// Testa a migração dos Buddys num Postgres em memória (PGlite).
// Rodar: npm i --no-save @electric-sql/pglite@0.2 && node scripts/test-buddy-sql.mjs supabase/migrations/20261212150000_buddy_server_mastery.sql
import { PGlite } from "@electric-sql/pglite";
import fs from "node:fs";
import assert from "node:assert/strict";

const sql = fs.readFileSync(process.argv[2], "utf8");
const db = new PGlite();
const U1 = "11111111-1111-1111-1111-111111111111", U2 = "22222222-2222-2222-2222-222222222222";
await db.exec(`
  CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role;
  CREATE SCHEMA auth;
  CREATE TABLE auth.users (id uuid PRIMARY KEY);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
  CREATE TYPE public.app_role AS ENUM ('admin','user');
  CREATE TABLE public.user_roles (user_id uuid, role app_role);
  CREATE FUNCTION public.has_role(_user_id uuid, _role app_role) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role) $$;
  CREATE TABLE public.subs (user_id uuid);
  CREATE FUNCTION public.is_buddy(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE AS $$ SELECT EXISTS (SELECT 1 FROM public.subs WHERE user_id = _user_id) $$;
  CREATE TABLE public.profiles (user_id uuid, display_name text);
  INSERT INTO auth.users VALUES ('${U1}'), ('${U2}');
  INSERT INTO public.profiles VALUES ('${U1}', 'Ana'), ('${U2}', 'Bia');
`);
await db.exec(sql);
await db.exec(sql); // a migração pode rodar duas vezes sem quebrar

const as = (uid) => db.exec(`SELECT set_config('test.uid', '${uid}', false)`);
const one = async (q, p = []) => (await db.query(q, p)).rows[0];
const ago = (sid, min) => db.query(`UPDATE buddy_sessions SET started_at = now() - ($2 || ' minutes')::interval WHERE id = $1`, [sid, String(min)]);
const start = async () => (await one(`SELECT buddy_session_start() AS id`)).id;
const finish = async (sid, min, correct, fam = "cristal") => (await one(`SELECT buddy_session_finish($1, $2, $3, $4) AS r`, [sid, min, correct, fam])).r;

// 1) sessão de 30 min choca ovo Estrela e soma maestria do companheiro
await as(U1);
let sid = await start();
await ago(sid, 31);
let r = await finish(sid, 30, 5);
assert.equal(r.counted, 30);
assert.equal(r.tier, "estrela");
assert.ok(r.hatched?.species, "chocou");
assert.equal(r.mastery, null, "sem companheiro antes do 1º ovo, sem maestria");
const first = r.hatched.species;
let st = r.state;
assert.equal(st.profile.active, first);
assert.equal(st.owned[0].ranked, 1);

// 2) segunda sessão: companheiro ganha minutos + 2×acertos de maestria
sid = await start();
await ago(sid, 21);
r = await finish(sid, 20, 6);
assert.equal(r.counted, 20);
assert.equal(r.mastery.gained, 20 + 2 * 6);
assert.equal(r.mastery.species, first);

// 3) chamar de novo sem tempo novo não conta nada nem choca outro ovo
r = await finish(sid, 20, 6);
assert.equal(r.counted, 0);
assert.equal(r.hatched, null);
assert.equal(r.mastery, null);

// 4) estender: só os minutos novos contam; sobe de ovo e choca de novo
await ago(sid, 46);
r = await finish(sid, 45, 9);
assert.equal(r.counted, 25);
assert.equal(r.tier, "cometa");
assert.equal(r.mastery.gained, 25 + 2 * 3);

// 5) minutos acima do relógio são cortados
sid = await start();
await ago(sid, 5);
r = await finish(sid, 120, 50);
assert.ok(r.counted <= 6, "cortado pelo tempo real: " + r.counted);
assert.equal(r.hatched, null);

// 6) sessão antiga depois de abrir outra (outra aba) é recusada
const old = sid;
sid = await start();
r = await finish(old, 10, 0);
assert.equal(r.error, "session_closed");

// 7) limite de 3 cópias: chocar muitas vezes nunca passa de 3
await db.exec(`INSERT INTO public.user_roles VALUES ('${U1}', 'admin')`);
for (let i = 0; i < 200; i++) await one(`SELECT buddy_admin_hatch('pingo', NULL, false, 'cristal', false) AS r`);
const counts = (await db.query(`SELECT count FROM buddy_owned WHERE user_id = $1`, [U1])).rows;
assert.ok(counts.every((c) => c.count <= 3));
const maxed = await one(`SELECT buddy_admin_hatch('pingo', 'calculino', false, NULL, false) AS r`);
assert.equal(maxed.r.maxed, true, "calculino já tem 3");
// ovos do admin não pontuam
const rk = await one(`SELECT sum(ranked)::int AS n FROM buddy_owned WHERE user_id = $1`, [U1]);
assert.equal(rk.n, 3, "só os 3 ovos das sessões (estrela, broto, cometa) pontuam");

// 8) Pro: Free nunca recebe Buddy Pro
await as(U2);
for (let i = 0; i < 120; i++) { const s2 = await start(); await ago(s2, 61); await finish(s2, 60, 0, null); }
const proOwned = await one(`SELECT count(*)::int AS n FROM buddy_owned o JOIN buddy_species s ON s.id = o.species_id WHERE o.user_id = $1 AND s.pro`, [U2]);
assert.equal(proOwned.n, 0);
const supremosFree = await one(`SELECT count(*)::int AS n FROM buddy_owned o JOIN buddy_species s ON s.id = o.species_id WHERE o.user_id = $1 AND s.rarity = 'supremo'`, [U2]);
assert.equal(supremosFree.n, 0, "Coroa não choca Supremo");

// 9) importação: uma vez só, sem pontuar, com validação
await db.exec(`DELETE FROM buddy_owned WHERE user_id = '${U2}'; UPDATE buddy_profiles SET imported_at = NULL, active = NULL WHERE user_id = '${U2}'`);
let imp = (await one(`SELECT buddy_import_local($1::jsonb, 'brotinho', '{"hatched": 3}'::jsonb) AS r`, [JSON.stringify({ brotinho: { xp: 99999, count: 9, shiny: 1, useShiny: true }, dourado: { xp: 1, count: 1 }, inventado: { xp: 1 } })])).r;
assert.equal(imp.owned.length, 1, "só espécie válida e não-Pro");
assert.equal(imp.owned[0].count, 3);
assert.equal(imp.owned[0].xp, 2000);
assert.equal(imp.owned[0].ranked, 0);
assert.equal(imp.profile.active, "brotinho");
imp = (await one(`SELECT buddy_import_local($1::jsonb, NULL, '{}'::jsonb) AS r`, [JSON.stringify({ goti: { count: 1 } })])).r;
assert.equal(imp.owned.length, 1, "segunda importação ignorada");

// 10) rankings
await db.exec(`UPDATE buddy_owned SET mastery = 600 WHERE user_id = '${U2}' AND species_id = 'brotinho'`);
const rare = (await db.query(`SELECT * FROM get_buddy_rare_ranking(10)`)).rows;
assert.ok(rare.find((x) => x.display_name === "Ana" && x.score > 0));
assert.ok(!rare.find((x) => x.display_name === "Bia" && x.distinct_count === 1 && x.best_species === "brotinho"), "importados não pontuam");
const mast = (await db.query(`SELECT * FROM get_buddy_mastery_ranking(10)`)).rows;
assert.equal(mast[0].display_name, "Bia");
assert.equal(mast[0].mastered, 1);
assert.equal(mast[0].best_species, "brotinho");

// 11) trocar companheiro e visual
await as(U1);
const anyOwned = (await one(`SELECT species_id FROM buddy_owned WHERE user_id = $1 AND species_id <> $2 LIMIT 1`, [U1, first])).species_id;
st = (await one(`SELECT buddy_set_active($1) AS r`, [anyOwned])).r;
assert.equal(st.profile.active, anyOwned);
st = (await one(`SELECT buddy_set_active('dourado') AS r`)).r;
assert.equal(st.profile.active, anyOwned, "não ativa Buddy que não tem");

// 12) sem login não entra
await as("");
await assert.rejects(() => db.query(`SELECT buddy_session_start()`));

// 13) distribuição: Coroa Free dá épico/lendário
await db.exec(`INSERT INTO auth.users VALUES ('33333333-3333-3333-3333-333333333333')`);
const tally = { epico: 0, lendario: 0, other: 0 };
for (let i = 0; i < 300; i++) {
  const p = await one(`WITH k AS (SELECT buddy_pick_species('33333333-3333-3333-3333-333333333333', 'folha', 'coroa', false) AS id) SELECT s.rarity FROM k JOIN buddy_species s ON s.id = k.id`);
  tally[p.rarity in tally ? p.rarity : "other"]++;
}
assert.equal(tally.other, 0);
console.log("Coroa Free (300):", tally);
console.log("TODOS OS TESTES PASSARAM");

// 14) chocar várias vezes seguidas não repete o mesmo Buddy dos 2 últimos ovos
for (let trial = 0; trial < 15; trial++) {
  const u = `33333333-3333-3333-3333-${String(trial).padStart(12, "0")}`;
  await db.query(`INSERT INTO auth.users VALUES ($1)`, [u]);
  const seq = [];
  for (let k = 0; k < 6; k++) {
    const sp = (await one(`SELECT buddy_pick_species($1, 'cristal', 'estrela', false) AS s`, [u])).s;
    await db.query(`SELECT buddy_hatch_into($1, $2, 'estrela', 0, true)`, [u, sp]);
    seq.push(sp);
  }
  for (let k = 1; k < seq.length; k++) {
    assert.notEqual(seq[k], seq[k - 1], `repetiu seguido: ${seq.join(", ")}`);
    if (k >= 2) assert.notEqual(seq[k], seq[k - 2], `repetiu um dos 2 últimos: ${seq.join(", ")}`);
  }
}
console.log("sem repetição seguida: ok");
