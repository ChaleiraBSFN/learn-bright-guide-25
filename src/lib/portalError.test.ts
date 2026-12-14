import { test } from "node:test";
import assert from "node:assert/strict";
import { portalFailure } from "./portalError.ts";

test("Pro do modo de teste não tem assinatura no Stripe", () => {
  assert.equal(portalFailure({ testMode: true, code: "no_customer" }), "test_mode");
  assert.equal(portalFailure({ testMode: true }), "test_mode");
});

test("conta sem cliente no Stripe", () => {
  assert.equal(portalFailure({ testMode: false, code: "no_customer" }), "no_customer");
});

test("e-mail não confirmado", () => {
  assert.equal(portalFailure({ testMode: false, code: "email_not_verified" }), "email_not_verified");
});

test("qualquer outro erro vira genérico", () => {
  assert.equal(portalFailure({ testMode: false, code: "request_failed" }), "generic");
  assert.equal(portalFailure({ testMode: false, code: 42 }), "generic");
  assert.equal(portalFailure({ testMode: false }), "generic");
});
