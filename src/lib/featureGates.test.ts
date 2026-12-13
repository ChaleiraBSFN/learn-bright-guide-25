import { test } from "node:test";
import assert from "node:assert/strict";
import { featureState, FEATURES, SECTION_KEYS } from "./featureGates.ts";

const allOn = {
  studyGenEnabled: true, exercisesEnabled: true, trailEnabled: true, groupsEnabled: true, rankingEnabled: true,
  creditsEnabled: true, updateNoticesEnabled: true, routineEnabled: true, chatEnabled: true,
};

test("chat desligado em Recursos fica escondido, mesmo com a seção ligada", () => {
  assert.equal(featureState("chat", { ...allOn, chatEnabled: false }, { chat_buddy: true }), "off");
});

test("chat com a seção em desenvolvimento mostra o aviso", () => {
  assert.equal(featureState("chat", allOn, { chat_buddy: false }), "dev");
});

test("Recursos desligado vence a seção em desenvolvimento", () => {
  assert.equal(featureState("chat", { ...allOn, chatEnabled: false }, { chat_buddy: false }), "off");
});

test("sem informação da seção, o recurso fica ligado", () => {
  assert.equal(featureState("chat", allOn, {}), "on");
  assert.equal(featureState("routine", allOn, {}), "on");
});

test("cada seção com recurso no site tem um uso", () => {
  for (const key of ["ranking", "trail", "study_groups", "community", "history", "carousel", "promo_banners", "engine_status",
    "subscription", "password_recovery", "exercises", "study_plan", "image_ocr", "chat_buddy",
    "external_sources", "images_section", "videos_section", "shop"]) {
    assert.ok(SECTION_KEYS.includes(key), `seção sem uso: ${key}`);
  }
});

test("seções que não existem no site (pix, exemplos) não aparecem no painel", () => {
  assert.ok(!SECTION_KEYS.includes("pix"));
  assert.ok(!SECTION_KEYS.includes("demo_examples"));
  assert.equal(new Set(SECTION_KEYS).size, SECTION_KEYS.length);
  assert.ok(Object.keys(FEATURES).length >= SECTION_KEYS.length);
});
