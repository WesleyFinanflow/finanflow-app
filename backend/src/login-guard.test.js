import { test } from "node:test";
import assert from "node:assert/strict";
import { createLoginGuard } from "./login-guard.js";

test("5 erros bloqueiam o e-mail por 15 min, igual a uma conta real", () => {
  let time = 0;
  const guard = createLoginGuard({}, () => time);
  for (let index = 0; index < 4; index += 1) { guard.fail("Fantasma@Example.test"); assert.equal(guard.isLocked("fantasma@example.test"), false); }
  guard.fail("fantasma@example.test");
  assert.equal(guard.isLocked("FANTASMA@example.test"), true);
  time = 15 * 60 * 1000 + 1;
  assert.equal(guard.isLocked("fantasma@example.test"), false);
});

test("outro e-mail não é afetado", () => {
  const guard = createLoginGuard();
  for (let index = 0; index < 5; index += 1) guard.fail("a@example.test");
  assert.equal(guard.isLocked("b@example.test"), false);
});
