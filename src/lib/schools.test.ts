import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { STATES, parseSchool, searchNames, type SchoolIndex } from "./schools.ts";

test("há uma lista com escolas para cada um dos 27 estados", () => {
  assert.equal(STATES.length, 27);
  for (const [uf] of STATES) {
    const index = JSON.parse(readFileSync(new URL(`../../public/escolas/${uf}.json`, import.meta.url), "utf8")) as SchoolIndex;
    const names = Object.values(index).flat();
    assert.ok(names.length > 100, uf);
    assert.ok(names.every((n) => /^[1-4]\S/.test(n)), uf);
  }
});

test("a busca ignora acento e ordem, e prioriza o começo", () => {
  const list = ["3EM João Paulo", "2Joao Paulo II", "4Colégio Sol"];
  assert.deepEqual(searchNames(list, "joão", 30, 1), ["2Joao Paulo II", "3EM João Paulo"]);
  assert.deepEqual(searchNames(list, "paulo em", 30, 1), ["3EM João Paulo"]);
  assert.deepEqual(searchNames(list, "zzz", 30, 1), []);
});

test("escola inválida é descartada", () => {
  assert.equal(parseSchool({ uf: "XX", city: "A", name: "Escola" }), null);
  assert.equal(parseSchool({ uf: "SP", city: "", name: "Escola" }), null);
  assert.deepEqual(parseSchool({ uf: "SP", city: "Campinas", name: " Colégio Sol ", network: "9" }), { uf: "SP", city: "Campinas", name: "Colégio Sol", network: "" });
});
