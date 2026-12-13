import { test } from "node:test";
import assert from "node:assert/strict";
import { activeEvents, brasiliaToday, easterDate, eventCta, nextWindow, rollEventSpecies } from "./buddyEvents.ts";

const keys = (day: string) => activeEvents(day).map((e) => e.key).sort();

test("Easter dates", () => {
  assert.equal(easterDate(2026), "2026-04-05");
  assert.equal(easterDate(2027), "2027-03-28");
  assert.equal(easterDate(2028), "2028-04-16");
});

test("Christmas is active on 2026-12-13", () => {
  assert.deepEqual(keys("2026-12-13"), ["natal"]);
  assert.deepEqual(keys("2026-12-25"), ["natal"]);
});

test("New Year is only January 1st", () => {
  assert.deepEqual(keys("2026-12-26"), []);
  assert.deepEqual(keys("2026-12-31"), []);
  assert.deepEqual(keys("2027-01-01"), ["ano-novo"]);
  assert.deepEqual(keys("2027-01-02"), []);
});

test("Carnival 2027 goes from Saturday to Ash Wednesday", () => {
  assert.deepEqual(keys("2027-02-05"), []);
  assert.deepEqual(keys("2027-02-06"), ["carnaval"]);
  assert.deepEqual(keys("2027-02-10"), ["carnaval"]);
  assert.deepEqual(keys("2027-02-11"), []);
});

test("The anniversary is April 12th and can overlap Easter", () => {
  assert.deepEqual(keys("2027-03-25"), ["pascoa"]);
  assert.deepEqual(keys("2027-03-30"), []);
  assert.deepEqual(keys("2027-04-11"), []);
  assert.deepEqual(keys("2027-04-12"), ["aniversario"]);
  assert.deepEqual(keys("2027-04-13"), []);
  // Páscoa 2028 é 16/04: a época dela inclui 12/04
  assert.deepEqual(keys("2028-04-12"), ["aniversario", "pascoa"]);
});

test("Halloween is October 31st and June Festival is June 15th", () => {
  assert.deepEqual(keys("2026-10-30"), []);
  assert.deepEqual(keys("2026-10-31"), ["halloween"]);
  assert.deepEqual(keys("2026-11-01"), []);
  assert.deepEqual(keys("2027-06-01"), []);
  assert.deepEqual(keys("2027-06-14"), []);
  assert.deepEqual(keys("2027-06-15"), ["junina"]);
  assert.deepEqual(keys("2027-06-16"), []);
  assert.deepEqual(keys("2027-10-12"), ["criancas"]);
});

test("nextWindow returns the current or the next window", () => {
  assert.deepEqual(nextWindow("natal", "2026-12-26"), { start: "2027-12-01", end: "2027-12-25", active: false });
  assert.deepEqual(nextWindow("natal", "2026-12-13"), { start: "2026-12-01", end: "2026-12-25", active: true });
  assert.deepEqual(nextWindow("ano-novo", "2026-12-13"), { start: "2027-01-01", end: "2027-01-01", active: false });
  assert.deepEqual(nextWindow("ano-novo", "2027-01-01"), { start: "2027-01-01", end: "2027-01-01", active: true });
  assert.deepEqual(nextWindow("aniversario", "2026-12-13"), { start: "2027-04-12", end: "2027-04-12", active: false });
  assert.deepEqual(nextWindow("pascoa", "2026-12-13"), { start: "2027-03-21", end: "2027-03-29", active: false });
});

test("rollEventSpecies follows chance, copies and season", () => {
  assert.equal(rollEventSpecies({}, "estrela", "2026-12-13", () => 0), "noelino");
  assert.equal(rollEventSpecies({ noelino: 3 }, "estrela", "2026-12-13", () => 0), null);
  assert.equal(rollEventSpecies({}, "supremo", "2026-12-13", () => 0), null);
  assert.equal(rollEventSpecies({}, "estrela", "2027-07-15", () => 0), null);
  assert.equal(rollEventSpecies({}, "estrela", "2026-12-13", () => 0.99), null);
  // 0.11 < 12% do Ovo Estrela, mas 0.11 >= 8% do Ovo Broto
  assert.equal(rollEventSpecies({}, "estrela", "2026-12-13", () => 0.11), "noelino");
  assert.equal(rollEventSpecies({}, "broto", "2026-12-13", () => 0.11), null);
  // duas épocas: só a que ainda tem cópias livres
  assert.equal(rollEventSpecies({ bolinho: 3 }, "coroa", "2028-04-12", () => 0), "pascoalino");
});

test("brasiliaToday uses the Sao Paulo calendar day", () => {
  // 02:00 UTC de 14/12 ainda é 13/12 em Brasília (UTC-3)
  assert.equal(brasiliaToday(new Date("2026-12-14T02:00:00Z")), "2026-12-13");
  assert.equal(brasiliaToday(new Date("2026-12-14T04:00:00Z")), "2026-12-14");
});

test("eventCta picks the banner button", () => {
  const base = { claimFree: true, claimed: false, loggedIn: true, copies: 0, routineOn: true };
  assert.equal(eventCta(base), "claim");
  assert.equal(eventCta({ ...base, copies: 3 }), "claim");
  assert.equal(eventCta({ ...base, claimed: true }), "claimed");
  assert.equal(eventCta({ ...base, loggedIn: false }), "signup");
  assert.equal(eventCta({ ...base, claimFree: false }), "study");
  assert.equal(eventCta({ ...base, claimFree: false, copies: 3 }), "collection");
  assert.equal(eventCta({ ...base, claimFree: false, routineOn: false }), "collection");
});
