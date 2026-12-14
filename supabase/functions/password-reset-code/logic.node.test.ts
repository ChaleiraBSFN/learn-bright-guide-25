import { test } from "node:test";
import assert from "node:assert/strict";
import { isMissingAccount, normalizeEmail, rateDecision, resetEmail } from "./logic.ts";

test("e-mail é normalizado e validado", () => {
  assert.equal(normalizeEmail("  Aluno@Exemplo.COM "), "aluno@exemplo.com");
  assert.equal(normalizeEmail("sem-arroba"), null);
  assert.equal(normalizeEmail("a@b"), null);
  assert.equal(normalizeEmail(42), null);
  assert.equal(normalizeEmail(`${"a".repeat(250)}@x.com`), null);
});

const now = Date.parse("2026-12-14T21:00:00Z");
const ago = (s: number) => now - s * 1000;

test("primeiro pedido passa", () => {
  assert.deepEqual(rateDecision({ emailTimes: [], ipTimes: [], now }), { allowed: true });
});

test("novo pedido do mesmo e-mail antes de 60 s espera o restante", () => {
  assert.deepEqual(rateDecision({ emailTimes: [ago(20)], ipTimes: [ago(20)], now }), { allowed: false, retryAfter: 40 });
});

test("no máximo 5 pedidos por e-mail por hora", () => {
  const five = [ago(3000), ago(2500), ago(2000), ago(1500), ago(100)];
  const r = rateDecision({ emailTimes: five, ipTimes: five, now });
  assert.equal(r.allowed, false);
  // libera quando o mais antigo da janela completar 1 hora
  assert.equal(r.retryAfter, 600);
});

test("no máximo 20 pedidos por aparelho (IP) por hora, somando e-mails diferentes", () => {
  const ipTimes = Array.from({ length: 20 }, (_, i) => ago(3500 - i * 100));
  const r = rateDecision({ emailTimes: [], ipTimes, now });
  assert.equal(r.allowed, false);
  assert.equal(r.retryAfter, 100);
});

test("pedidos com mais de 1 hora não contam", () => {
  const old = Array.from({ length: 30 }, () => ago(4000));
  assert.deepEqual(rateDecision({ emailTimes: old, ipTimes: old, now }), { allowed: true });
});

test("e-mail do código mostra só os dígitos e usa o idioma pedido", () => {
  const pt = resetEmail("123456", "pt-BR");
  assert.match(pt.subject, /código/i);
  assert.match(pt.html, /123456/);
  assert.match(pt.text, /123456/);
  const en = resetEmail("123456", "en");
  assert.match(en.subject, /code/i);
  // idioma desconhecido cai no português
  assert.equal(resetEmail("123456", "xx").subject, pt.subject);
});

test("o código no e-mail nunca leva HTML", () => {
  assert.throws(() => resetEmail("<b>1</b>", "pt-BR"));
});

test("e-mail sem conta é reconhecido pela resposta do login", () => {
  assert.equal(isMissingAccount({ message: "User with this email not found", status: 404 }), true);
  assert.equal(isMissingAccount({ message: "User not found" }), true);
  assert.equal(isMissingAccount({ message: "anything", code: "user_not_found" }), true);
  assert.equal(isMissingAccount({ message: "Database error", status: 500 }), false);
  assert.equal(isMissingAccount(null), false);
});
