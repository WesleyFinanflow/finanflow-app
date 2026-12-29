import { test } from "node:test";
import assert from "node:assert/strict";
import { linkGoogleAccount } from "./google-link.js";

const now = new Date("2026-12-15T12:00:00Z");

test("conta com senha e e-mail nunca confirmado perde a senha ao vincular o Google", () => {
  const user = { passwordHash: "hash-do-atacante", emailVerified: false, passwordVersion: 2, passwordResetTokenHash: "x" };
  const result = linkGoogleAccount(user, "google-123", now);
  assert.equal(result.passwordRemoved, true);
  assert.equal(user.passwordHash, undefined);
  assert.equal(user.passwordVersion, 3, "sessões antigas precisam deixar de valer");
  assert.equal(user.passwordResetTokenHash, undefined);
  assert.equal(user.googleId, "google-123");
  assert.equal(user.emailVerified, true);
});

test("conta com e-mail já confirmado mantém a senha", () => {
  const user = { passwordHash: "hash-do-dono", emailVerified: true, passwordVersion: 0 };
  const result = linkGoogleAccount(user, "google-123", now);
  assert.equal(result.passwordRemoved, false);
  assert.equal(user.passwordHash, "hash-do-dono");
  assert.equal(user.passwordVersion, 0);
  assert.equal(user.googleId, "google-123");
});

test("conta que já era do Google não é alterada além do e-mail confirmado", () => {
  const user = { googleId: "google-123", emailVerified: false, passwordVersion: 1 };
  const result = linkGoogleAccount(user, "google-123", now);
  assert.equal(result.passwordRemoved, false);
  assert.equal(user.passwordVersion, 1);
  assert.equal(user.emailVerified, true);
});
