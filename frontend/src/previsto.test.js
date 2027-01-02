import test from "node:test";
import assert from "node:assert/strict";
import { previstoDoMes, previstoPorConta, vencimentos } from "./previsto.js";
const accounts = [{ _id: "a", name: "Nubank", balance: 1000, isPrimary: true }, { _id: "b", name: "Santander", balance: 500 }];
const mes = "2027-01";
const item = (extra) => ({ type: "despesa", status: "pendente", date: "2027-01-10", amount: 100, accountId: "a", ...extra });
const transactions = [
  item({ type: "receita", amount: 300 }), item({ amount: 100.1 }), item({ amount: 50, accountId: "b" }), item({ amount: 20, accountId: null }),
  item({ amount: 999, date: "2027-02-01" }), item({ amount: 40, status: "pago" }), item({ amount: 480, cardId: "c" }),
];
const cards = [{ _id: "c", faturas: [{ vence: "2027-01-12", aberto: 480 }, { vence: "2027-02-12", aberto: 70 }] }];

test("previsto = saldo + receitas − compromissos do mês, no total e na principal", () => {
  assert.equal(previstoDoMes({ accounts, transactions, cards, mes }), 1109.9); // 1460 + 300 − (170,10 + 480)
  assert.equal(previstoDoMes({ accounts, transactions, cards, mes, principal: true }), 659.9); // 960 + 300 − 120,10 − 480
});
test("previsto por conta soma o mesmo que o total", () => {
  const mapa = previstoPorConta({ accounts, transactions, cards, mes });
  assert.equal(mapa.get("a"), 659.9);
  assert.equal(mapa.get("b"), 450);
});
test("sem conta principal escolhida, cai para o total", () => {
  assert.equal(previstoDoMes({ accounts: [{ _id: "a", balance: 10 }], transactions: [], mes, principal: true }), 10);
});
test("contas a vencer: semana, 14 dias, atrasadas e nenhuma", () => {
  const em = (date, extra) => item({ date, ...extra });
  const ler = (lista) => { const { titulo, apoio } = vencimentos(lista, "2027-01-02"); return [titulo, apoio]; };
  assert.deepEqual(ler([em("2027-01-05"), em("2027-01-09"), em("2027-01-10")]), ["2 esta semana", "Nos próximos 7 dias"]);
  assert.deepEqual(ler([em("2027-01-02"), em("2027-01-01")]), ["1 esta semana", "E mais 1 atrasada"]);
  assert.deepEqual(ler([em("2027-01-16"), em("2027-01-17")]), ["1 em 14 dias", "Nada nos próximos 7 dias"]);
  assert.deepEqual(ler([em("2027-01-01"), em("2026-12-01")]), ["2 atrasadas", "Resolva primeiro"]);
  assert.deepEqual(ler([em("2027-01-05", { cardId: "c" }), em("2027-01-05", { status: "pago" }), em("2027-01-05", { type: "receita" })]), ["Nenhuma", "Nos próximos 14 dias"]);
  assert.deepEqual(ler([em("2027-01-05", { type: "fatura" })]), ["1 esta semana", "Nos próximos 7 dias"]);
});
