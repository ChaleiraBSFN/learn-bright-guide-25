import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanCode, resetErrorKind } from "./passwordReset.ts";

test("código aceita só dígitos e ignora espaços e traços colados", () => {
  assert.equal(cleanCode(" 123 456 "), "123456");
  assert.equal(cleanCode("12-34-56"), "123456");
  assert.equal(cleanCode("abc"), "");
  assert.equal(cleanCode("12345678901"), "1234567890");
});

test("código vencido ou errado", () => {
  assert.equal(resetErrorKind({ code: "otp_expired", message: "Token has expired or is invalid" }), "code_invalid");
  assert.equal(resetErrorKind({ message: "Token has expired or is invalid" }), "code_invalid");
});

test("senha fraca ou vazada", () => {
  assert.equal(resetErrorKind({ code: "weak_password", message: "Password is known to be weak" }), "weak");
  assert.equal(resetErrorKind({ message: "Password should be at least 6 characters." }), "weak");
});

test("senha igual à anterior", () => {
  assert.equal(resetErrorKind({ code: "same_password", message: "New password should be different" }), "same");
});

test("muitas tentativas", () => {
  assert.equal(resetErrorKind({ status: 429, message: "x" }), "rate");
  assert.equal(resetErrorKind({ code: "over_request_rate_limit" }), "rate");
});

test("sessão perdida no meio do caminho", () => {
  assert.equal(resetErrorKind({ code: "session_not_found" }), "session");
  assert.equal(resetErrorKind({ message: "Auth session missing!" }), "session");
});

test("resto é genérico", () => {
  assert.equal(resetErrorKind({ message: "network down" }), "generic");
  assert.equal(resetErrorKind(null), "generic");
});
