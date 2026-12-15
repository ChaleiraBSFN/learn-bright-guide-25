import { test } from "node:test";
import assert from "node:assert/strict";
import { signupErrorCode } from "./logic.ts";

test("senha fraca ou vazada é informada ao aluno", () => {
  assert.equal(signupErrorCode({ code: "weak_password", message: "Password is known to be weak and easy to guess, please choose a different one." }), "weak_password");
  assert.equal(signupErrorCode({ message: "Password is known to be weak and easy to guess" }), "weak_password");
  assert.equal(signupErrorCode({ message: "Password should be at least 6 characters." }), "weak_password");
});

test("limite de cadastros vira aviso de espera", () => {
  assert.equal(signupErrorCode({ status: 429, message: "email rate limit exceeded" }), "rate");
  assert.equal(signupErrorCode({ code: "over_email_send_rate_limit", message: "x" }), "rate");
});

test("o resto continua genérico (não revela se o e-mail já tem conta)", () => {
  assert.equal(signupErrorCode({ message: "User already registered" }), "generic");
  assert.equal(signupErrorCode({ message: "Database error saving new user" }), "generic");
  assert.equal(signupErrorCode(null), "generic");
});
