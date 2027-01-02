import { ArrowDown, ArrowLeftRight, ArrowUp, ChartPie, CreditCard, Eye, EyeOff, FileDown, HeartHandshake, House, KeyRound, ListChecks, Plus, Settings, Sparkles, TrendingUp, UserRound } from "lucide-react";
import { BankMark } from "./BankPicker.jsx";
import { calculateAccountBalances, defaultAccountId } from "./account-balances.js";
import { today } from "./app-shared.js";
import { comOlho } from "./brl.js";
import { ehDinheiro, lugarDe } from "./carteira.js";
import { mesAtual, nomeDoMes, totaisDoMes } from "./mes-atual.js";
import { previstoDoMes, vencimentos } from "./previsto.js";

// Peças que só existem no computador (≥1024px): o celular não baixa este arquivo.

const GRUPOS = [
  ["", [["Início", House], ["Lançamentos", ListChecks], ["Contas", CreditCard]]],
  ["Mais", [["Planejamento", TrendingUp], ["Transferir", ArrowLeftRight], ["Relatórios", ChartPie], ["Assistente", Sparkles], ["Espaço do casal", HeartHandshake, "Casal"], ["Importar extrato", FileDown], ["Conectar assistente", KeyRound]]],
  ["Sistema", [["Configurações", Settings], ["Perfil", UserRound]]],
];

// Barra lateral. `ligados` diz quais telas opcionais existem para esta pessoa.
export function Barra({ activeMenu, go, onNew, onTransfer, ligados }) {
  const mostra = (nome) => ({ Transferir: ligados.transferir, Planejamento: ligados.planejamento, "Relatórios": ligados.relatorios, Perfil: activeMenu === "Perfil" })[nome] ?? true;
  return <>
    <button type="button" className="desk-novo" onClick={onNew}><Plus size={20} aria-hidden="true" />Novo lançamento</button>
    <nav className="sidebar-nav" aria-label="Menu">
      {GRUPOS.map(([titulo, itens]) => <div key={titulo} className="desk-grupo" role={titulo ? "group" : undefined} aria-label={titulo || undefined}>
        {titulo && <span className="desk-grupo-titulo" aria-hidden="true">{titulo}</span>}
        {itens.filter(([nome]) => mostra(nome)).map(([nome, Icone, menu = nome]) => <button type="button" key={nome} className={activeMenu === menu ? "active" : ""} aria-label={nome} aria-current={activeMenu === menu ? "page" : undefined} onClick={nome === "Transferir" ? onTransfer : () => go(menu)}>
          <Icone size={20} aria-hidden="true" /><span className="nav-label-full">{nome}</span>
        </button>)}
      </div>)}
    </nav>
  </>;
}

const tamanho = (texto) => (texto.length > 15 ? " is-longer" : texto.length > 13 ? " is-long" : "");

// Cartão azul do Início: saldo, receitas, despesas e contas a vencer, tudo dentro dele.
export function Azul({ hideValues, onOlho, hasData, summary, balanceView, onBalanceView, accounts, transactions, faturas, cards, proprias, onVencimentos }) {
  const money = comOlho(hideValues), ou = (valor) => (hasData ? money(valor) : "—");
  const mes = mesAtual(), { receitas, despesas } = totaisDoMes(transactions, mes, proprias);
  const previsto = previstoDoMes({ accounts, transactions, cards, mes, principal: balanceView === "principal" });
  const { lista, titulo, apoio } = vencimentos([...transactions, ...faturas], today);
  const saldo = hasData ? money(summary.balance) : "Aguardando dados", olho = hideValues ? "Mostrar valores" : "Ocultar valores";
  return <div className="saldo-card azul">
    <div className="azul-saldo">
      <div className="saldo-label"><span>{balanceView === "principal" ? "Saldo da conta principal" : "Saldo total"}</span><button type="button" className="saldo-eye" onClick={onOlho} aria-label={olho} title={olho}>{hideValues ? <EyeOff size={14} /> : <Eye size={14} />}</button></div>
      <strong className={`saldo-value${hasData ? tamanho(saldo) : " no-data"}`} data-money>{saldo}</strong>
      <p className="azul-previsto">Previsto até o fim do mês: <b data-money>{ou(previsto)}</b></p>
      {balanceView && <div className="saldo-trend" role="group" aria-label="Qual saldo mostrar">{[["principal", "Principal"], ["total", "Total"]].map(([vista, nome]) => <button type="button" key={vista} className={balanceView === vista ? "azul-pilula" : "azul-pilula balance-view-toggle"} aria-pressed={balanceView === vista} onClick={() => onBalanceView(vista)}>{nome}</button>)}</div>}
    </div>
    <div className="saldo-split">
      {[["income", "Receitas", receitas, "Entradas do mês", ArrowUp], ["expense", "Despesas", despesas, "Saídas do mês", ArrowDown]].map(([tipo, nome, valor, texto, Seta]) => <div key={tipo} className={`saldo-item ${tipo}`}>
        <span>{nome} de {nomeDoMes(mes)}<strong className={tamanho(ou(valor)).trim() || undefined} data-money>{ou(valor)}</strong><small><Seta size={12} aria-hidden="true" />{texto}</small></span>
      </div>)}
    </div>
    <div className="azul-vencer">
      <span>Contas a vencer</span><strong>{titulo}</strong><small>{apoio}</small>
      <button type="button" onClick={() => onVencimentos(lista)}>Ver vencimentos</button>
    </div>
  </div>;
}

const diaCurto = (dia) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" }).format(new Date(`${dia}T12:00:00`)).replace(".", "");

// Coluna da direita do Início: contas, próximos vencimentos e gastos por categoria.
export function Lado({ hideValues, proprias, accounts, transactions, faturas, selectedMonthKey, go }) {
  const money = comOlho(hideValues);
  const saldos = calculateAccountBalances(accounts, transactions), saldoDe = new Map(saldos.accounts.map((conta) => [String(conta.id), conta.balance]));
  const principal = defaultAccountId(accounts), ativas = accounts.filter((conta) => !conta.archived).sort((a, b) => (String(b._id) === principal) - (String(a._id) === principal));
  const resto = saldos.total - ativas.reduce((soma, conta) => soma + (saldoDe.get(String(conta._id)) || 0), 0);
  const vencendo = vencimentos([...transactions, ...faturas], today).lista.slice(0, 5);
  const gasto = new Map();
  for (const item of transactions) if ((item.type === "despesa" || item.type === "divida") && String(item.date || "").slice(0, 7) === selectedMonthKey && !proprias?.has(String(item._id))) { const nome = String(item.category || "Outros"); gasto.set(nome, (gasto.get(nome) || 0) + Number(item.amount || 0)); }
  const categorias = [...gasto].sort((a, b) => b[1] - a[1]).slice(0, 5), maior = categorias[0]?.[1] || 1;
  return <aside className="home-side" aria-label="Contas, vencimentos e gastos por categoria">
    {ativas.length > 0 && <section className="panel side-panel">
      <div className="panel-head"><h2>Suas contas</h2><button type="button" className="text-action" aria-label="Ver todas as contas" onClick={() => go("Contas")}>Ver todas</button></div>
      <ul className="side-contas">
        {ativas.map((conta) => <li key={conta._id}><BankMark className="bank-mark" code={conta.bankCode} lugar={lugarDe(conta)} name={conta.name} color={conta.color || (ehDinheiro(conta) ? "" : "#1B2A6B")} /><span><b>{conta.name}</b><small>{String(conta._id) === principal ? "Principal" : ehDinheiro(conta) ? "Dinheiro em mãos" : "Conta"}</small></span><strong data-money>{money(saldoDe.get(String(conta._id)) || 0)}</strong></li>)}
        {Math.abs(resto) >= 0.005 && <li><i aria-hidden="true" /><span><b>Arquivadas e sem conta</b></span><strong data-money>{money(resto)}</strong></li>}
      </ul>
    </section>}
    {vencendo.length > 0 && <section className="panel side-panel">
      <div className="panel-head"><h2>Contas vencendo</h2><small>Próximos 14 dias</small></div>
      <ul className="side-list">{vencendo.map((item) => <li key={item._id}><span className="side-date">{diaCurto(item.date)}</span><span className="side-name">{item.description}</span><strong data-money>{money(item.amount)}</strong></li>)}</ul>
    </section>}
    <section className="panel side-panel">
      <div className="panel-head"><h2>Gastos por categoria</h2><small>{nomeDoMes(selectedMonthKey)}</small></div>
      {categorias.length ? <ul className="side-bars">{categorias.map(([nome, valor]) => <li key={nome}><div><span className="side-name">{nome}</span><strong data-money>{money(valor)}</strong></div><i aria-hidden="true"><b style={{ width: `${Math.max(4, Math.round((valor / maior) * 100))}%` }} /></i></li>)}</ul> : <p className="home-empty">Sem despesas neste mês.</p>}
    </section>
  </aside>;
}
