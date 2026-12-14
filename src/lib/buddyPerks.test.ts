import { test } from "node:test";
import assert from "node:assert/strict";
import { BASE_COMBO_CAP, NO_PERKS, RARITY_PERKS, finishBonus, perkLines, scoreAnswer } from "./buddyPerks.ts";

const ORDER = ["comum", "raro", "epico", "lendario", "supremo"] as const;

test("every perk grows (or stays) with rarity, and the rarest get much more", () => {
  for (const key of Object.keys(NO_PERKS) as Array<keyof typeof NO_PERKS>) {
    for (let i = 1; i < ORDER.length; i++) {
      assert.ok(RARITY_PERKS[ORDER[i]][key] >= RARITY_PERKS[ORDER[i - 1]][key], `${key} ${ORDER[i]}`);
    }
  }
  assert.ok(RARITY_PERKS.supremo.xpPct >= RARITY_PERKS.comum.xpPct * 6);
  assert.ok(RARITY_PERKS.lendario.freeHints >= 5);
  assert.ok(RARITY_PERKS.supremo.shinyMult >= 3);
  assert.ok(RARITY_PERKS.comum.xpPct > 5, "even common Buddys got stronger");
});

test("combo counts up to the Buddy's combo cap", () => {
  const plain = scoreAnswer({ nota: 10, correta: true, combo: 9, savesUsed: 0, hintPaid: false, perks: NO_PERKS });
  assert.equal(plain.base, 20 + BASE_COMBO_CAP * 2);
  const sup = scoreAnswer({ nota: 10, correta: true, combo: 9, savesUsed: 0, hintPaid: false, perks: RARITY_PERKS.supremo });
  assert.equal(sup.base, 20 + 10 * 2);
  assert.equal(sup.combo, 10);
  assert.equal(sup.extra, Math.round((sup.base * RARITY_PERKS.supremo.xpPct) / 100));
  assert.equal(sup.gained, sup.base + sup.extra);
});

test("a wrong answer keeps the combo while the Buddy still has combo saves", () => {
  const perks = { ...NO_PERKS, comboSaves: 1 };
  const saved = scoreAnswer({ nota: 3, correta: false, combo: 4, savesUsed: 0, hintPaid: false, perks });
  assert.deepEqual([saved.combo, saved.saved], [4, true]);
  const lost = scoreAnswer({ nota: 3, correta: false, combo: 4, savesUsed: 1, hintPaid: false, perks });
  assert.deepEqual([lost.combo, lost.saved], [0, false]);
  const nothingToSave = scoreAnswer({ nota: 3, correta: false, combo: 0, savesUsed: 0, hintPaid: false, perks });
  assert.equal(nothingToSave.saved, false);
});

test("a paid hint costs 2 XP but an answer always gives at least 1", () => {
  assert.equal(scoreAnswer({ nota: 0, correta: false, combo: 0, savesUsed: 0, hintPaid: true, perks: NO_PERKS }).base, 1);
  assert.equal(scoreAnswer({ nota: 5, correta: false, combo: 0, savesUsed: 0, hintPaid: true, perks: NO_PERKS }).base, 8);
});

test("finishing a session with answers gives the finish bonus", () => {
  assert.equal(finishBonus(RARITY_PERKS.lendario, 3), RARITY_PERKS.lendario.finishXp);
  assert.equal(finishBonus(RARITY_PERKS.lendario, 0), 0);
});

test("perkLines lists the new perks and hides the default combo cap", () => {
  const keys = perkLines(RARITY_PERKS.supremo).map((l) => l.key);
  assert.ok(keys.includes("comboCap") && keys.includes("comboSaves") && keys.includes("finishXp"));
  assert.ok(!perkLines({ ...NO_PERKS, xpPct: 5 }).some((l) => l.key === "comboCap"));
});
