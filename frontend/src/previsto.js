import { calculateSummary, isMealTransaction } from "./finance.js";
import { aVencer } from "./mes-atual.js";
import { calculateAccountBalances, calculatePrincipalSummary, defaultAccountId } from "./account-balances.js";

// Só leitura, para as telas do computador: previsto até o fim do mês e contas a vencer.
const cents = (valor) => Math.round(Number(valor || 0) * 100);
const faturasDoMes = (cards, mes) => calculateSummary([], [], 0, mes, cards).commitments;

// Previsto = saldo + receitas pendentes do mês − compromissos do mês (despesas, dívidas, metas e faturas em aberto).
// Na conta principal entram também as faturas: é dela que o app sugere pagar.
export function previstoDoMes({ accounts, transactions, cards = [], mes, principal }) {
  const s = (principal && calculatePrincipalSummary(accounts, transactions, 0, mes)) || null;
  const t = s || calculateSummary(accounts, transactions, 0, mes, cards);
  return (cents(t.balance) + cents(t.income) - cents(t.commitments) - (s ? cents(faturasDoMes(cards, mes)) : 0)) / 100;
}

// O mesmo, conta por conta. Pendente sem conta definida vai para a principal, como no servidor.
export function previstoPorConta({ accounts, transactions, cards = [], mes }) {
  const principal = defaultAccountId(accounts), saldo = new Map(calculateAccountBalances(accounts, transactions).accounts.map((c) => [String(c.id), cents(c.balance)]));
  const somar = (id, valor) => { if (saldo.has(id)) saldo.set(id, saldo.get(id) + valor); };
  for (const item of transactions) {
    if (item.status === "pago" || item.cardId || isMealTransaction(item) || String(item.date || "").slice(0, 7) !== mes) continue;
    const sinal = { receita: 1, despesa: -1, divida: -1, meta: -1 }[item.type];
    if (sinal) somar(item.accountId == null ? principal : String(item.accountId), sinal * cents(item.amount));
  }
  somar(principal, -cents(faturasDoMes(cards, mes)));
  return new Map([...saldo].map(([id, valor]) => [id, valor / 100]));
}

const somaDias = (dia, n) => new Date(new Date(`${dia}T12:00:00`).getTime() + n * 86_400_000).toLocaleDateString("en-CA");

export function vencimentos(itens, hoje) {
  const lista = itens.filter((item) => aVencer(item) && item.date && item.date <= somaDias(hoje, 14)).sort((a, b) => a.date.localeCompare(b.date));
  const atrasadas = lista.filter((item) => item.date < hoje).length, semana = lista.filter((item) => item.date >= hoje && item.date <= somaDias(hoje, 7)).length;
  const depois = lista.length - atrasadas - semana, atraso = `${atrasadas} ${atrasadas === 1 ? "atrasada" : "atrasadas"}`;
  const titulo = semana ? `${semana} esta semana` : depois ? `${depois} em 14 dias` : atrasadas ? atraso : "Nenhuma";
  const apoio = atrasadas && (semana || depois) ? `E mais ${atraso}` : semana ? "Nos próximos 7 dias" : depois ? "Nada nos próximos 7 dias" : atrasadas ? "Resolva primeiro" : "Nos próximos 14 dias";
  return { lista, titulo, apoio };
}
