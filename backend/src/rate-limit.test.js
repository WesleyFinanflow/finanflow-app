import { test } from "node:test";
import assert from "node:assert/strict";
import { createRateLimit } from "./rate-limit.js";
import { newInviteCode } from "./invite-code.js";

function call(limit, req) {
  let status = 200;
  const res = { set() {}, status(code) { status = code; return this; }, json() { return this; } };
  limit(req, res, () => {});
  return status;
}

test("rota com parâmetro: trocar o código não abre um balde novo", () => {
  const limit = createRateLimit({ windowMs: 60000, max: 3 });
  const statuses = [];
  for (let index = 0; index < 5; index += 1) statuses.push(call(limit, { ip: "1.1.1.1", method: "GET", baseUrl: "", route: { path: "/api/invites/:code" }, path: `/api/invites/FF-${index}` }));
  assert.deepEqual(statuses, [200, 200, 200, 429, 429]);
});

test("IPs diferentes têm baldes diferentes, e a janela reinicia", () => {
  let time = 0;
  const limit = createRateLimit({ windowMs: 1000, max: 1 }, () => time);
  const req = (ip) => ({ ip, method: "POST", route: { path: "/x" }, path: "/x" });
  assert.equal(call(limit, req("1.1.1.1")), 200);
  assert.equal(call(limit, req("1.1.1.1")), 429);
  assert.equal(call(limit, req("2.2.2.2")), 200);
  time = 1001;
  assert.equal(call(limit, req("1.1.1.1")), 200);
});

test("por usuário: trocar de IP não zera o limite da mesma conta", () => {
  const limit = createRateLimit({ windowMs: 60000, max: 2, perUser: true });
  const req = (ip) => ({ ip, user: { _id: "abc" }, method: "POST", route: { path: "/api/coupons/redeem" }, path: "/api/coupons/redeem" });
  assert.deepEqual([call(limit, req("1.1.1.1")), call(limit, req("2.2.2.2")), call(limit, req("3.3.3.3"))], [200, 200, 429]);
});

test("código de convite: formato e unicidade", () => {
  const codes = new Set(Array.from({ length: 2000 }, () => newInviteCode()));
  assert.equal(codes.size, 2000);
  for (const code of codes) assert.match(code, /^FF-[A-HJKMNP-Z2-9]{10}$/);
});
