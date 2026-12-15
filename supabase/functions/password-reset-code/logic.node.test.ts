import { test } from "node:test";
import assert from "node:assert/strict";
import { deliveryStatus, isEmailId, isMissingAccount, normalizeEmail, pickSender, rateDecision, resetEmail, smtpFailureReason } from "./logic.ts";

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

test("pedidos seguidos do mesmo e-mail passam sem espera, até o 6º", () => {
  const five = [ago(50), ago(40), ago(30), ago(20), ago(5)];
  assert.deepEqual(rateDecision({ emailTimes: five, ipTimes: five, now }), { allowed: true });
});

test("no máximo 6 pedidos por e-mail por hora", () => {
  const six = [ago(3000), ago(2500), ago(2000), ago(1500), ago(1000), ago(100)];
  const r = rateDecision({ emailTimes: six, ipTimes: six, now });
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

test("estado da entrega do e-mail vem do último evento do Resend", () => {
  for (const e of ["delivered", "opened", "clicked", "complained"]) assert.equal(deliveryStatus(e), "delivered");
  for (const e of ["bounced", "failed", "canceled"]) assert.equal(deliveryStatus(e), "failed");
  for (const e of ["queued", "scheduled", "sent", "delivery_delayed"]) assert.equal(deliveryStatus(e), "sent");
  assert.equal(deliveryStatus(undefined), "unknown");
  assert.equal(deliveryStatus(42), "unknown");
});

test("só aceita consultar entrega com id no formato do Resend", () => {
  assert.equal(isEmailId("4ef9a417-02e9-4d39-ad75-9611e0fcc33c"), true);
  assert.equal(isEmailId("../emails"), false);
  assert.equal(isEmailId(""), false);
  assert.equal(isEmailId(null), false);
});

test("remetente: Gmail do site quando configurado, senão Resend, senão nenhum (link)", () => {
  assert.deepEqual(pickSender({ GMAIL_USER: "Site@Gmail.com", GMAIL_APP_PASSWORD: "abcd efgh ijkl mnop" }),
    { kind: "gmail", user: "site@gmail.com", pass: "abcdefghijklmnop" });
  assert.deepEqual(pickSender({ GMAIL_USER: "site@gmail.com", GMAIL_APP_PASSWORD: "abcdefghijklmnop", RESET_CODE_FROM: "x <a@b.com>", RESEND_API_KEY: "re_1" }),
    { kind: "gmail", user: "site@gmail.com", pass: "abcdefghijklmnop" });
  assert.deepEqual(pickSender({ RESET_CODE_FROM: "LB <a@b.com>", RESEND_API_KEY: "re_1" }),
    { kind: "resend", from: "LB <a@b.com>", key: "re_1" });
  assert.equal(pickSender({ GMAIL_USER: "site@gmail.com" }), null);
  assert.equal(pickSender({ GMAIL_USER: "não é e-mail", GMAIL_APP_PASSWORD: "abcdefghijklmnop" }), null);
  assert.equal(pickSender({}), null);
});

test("motivo da falha do Gmail vira uma categoria sem dados sensíveis", () => {
  assert.equal(smtpFailureReason({ code: "EAUTH", message: "Invalid login: 535-5.7.8 Username and Password not accepted" }), "auth");
  assert.equal(smtpFailureReason({ code: "ETIMEDOUT", message: "Connection timeout" }), "timeout");
  assert.equal(smtpFailureReason({ message: "send timeout" }), "timeout");
  assert.equal(smtpFailureReason({ code: "ECONNECTION", message: "connect ECONNREFUSED" }), "connection");
  assert.equal(smtpFailureReason({ code: "EENVELOPE", message: "No recipients defined" }), "other");
  assert.equal(smtpFailureReason("boom"), "other");
});
