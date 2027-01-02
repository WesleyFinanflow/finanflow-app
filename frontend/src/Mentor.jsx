import { useEffect, useRef, useState } from "react";
import { ShieldCheck, Sparkles, Target } from "lucide-react";
import BotaoAcao from "./BotaoAcao.jsx";
import MoneyInput from "./MoneyInput.jsx";
import { comOlho } from "./brl.js";
import { EDUCACAO } from "./mentor-educacao.js";
import { avisosDeLimite, caberNaSobra, distancia, ehReserva, lerLembrete, lerPlano, planoDaReserva, planoDasDividas, proximoPasso, reais, somaMeses, tempoPara, valorParaQuitar } from "./mentor.js";
import "./mentor.css";

// Telas do mentor dentro do Planejamento. As contas ficam em mentor.js; aqui só se mostra e se confirma. Nada é salvo sem o toque em Confirmar.
const emReais = (esconder) => { const formato = comOlho(esconder); return (centavos) => formato(reais(centavos)); };
const mesAno = (chave) => new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" }).format(new Date(`${chave}-01T12:00:00`));
const meses = (n) => `${n} ${n === 1 ? "mês" : "meses"}`;
const decimal = (centavos) => (centavos > 0 ? (centavos / 100).toFixed(2) : "");
const centavos = (texto) => Math.round(Number(texto || 0) * 100);

export function Bloco({ selo, parte, escuro, children }) {
  return <section className={`mentor${escuro ? " mentor-escuro" : ""}`} aria-label={`Mentor: ${selo}`}>
    <p className="mentor-selo"><Sparkles size={16} aria-hidden="true" />MENTOR · {selo}</p>
    {children}
    <details className="mentor-licao"><summary>Entenda como pensar nisso</summary><ul>{EDUCACAO[parte].pontos.map((ponto) => <li key={ponto}>{ponto}</li>)}</ul></details>
  </section>;
}
const Conta = ({ linhas }) => <dl className="mentor-conta">{linhas.filter(Boolean).map(([rotulo, valor, forte]) => <div key={rotulo} className={forte ? "forte" : undefined}><dt>{rotulo}</dt><dd>{valor}</dd></div>)}</dl>;
const Cortes = ({ cortes, m, titulo = "Onde cortar" }) => (cortes.length > 0 && <><p className="mentor-sub">{titulo}</p><ul className="mentor-cortes">{cortes.map((corte) => <li key={corte.nome}>{corte.nome}: de {m(corte.hoje)} para {m(corte.sugerido)} <b>(libera {m(corte.libera)})</b></li>)}</ul></>);
const SemDados = ({ r }) => <p>{r.falta.length === 2 ? "Lance suas receitas e despesas do mês para o mentor calcular." : `Faltam as ${r.falta[0]} deste mês. Lance para o mentor calcular.`}</p>;
const PrimeiroDividas = ({ r }) => <p>{r.ativas.length ? "Primeiro as dívidas: a sua sobra está reservada para o plano lá embaixo. Aceite o plano das dívidas, e o que restar volta para cá." : "Primeiro o saldo: ele está negativo, e a sua sobra vai para tirá-lo do vermelho. Depois ela volta para cá."}</p>;

// Mostra o que vai acontecer e só grava no segundo toque. `itens` e `fazer` ficam congelados na hora em que a pessoa abre a confirmação.
// `aoAbrir` avisa a tela enquanto a confirmação está aberta: ela não troca de lugar antes de a pessoa ver o "✓ Pronto" ou o erro.
function Aceitar({ rotulo = "Aceitar plano", itens, fazer, disabled, aoAbrir, children }) {
  const [pedido, setPedido] = useState(null), [erro, setErro] = useState("");
  const trava = useState(false); // salvando: o "Voltar" não pode receber o segundo toque de um toque duplo
  const caixa = useRef(null);
  useEffect(() => { if (pedido) caixa.current?.scrollIntoView({ block: "nearest" }); }, [pedido]);
  const fechar = () => { setPedido(null); aoAbrir?.(false); };
  if (!pedido) return <div className="mentor-botoes"><button type="button" className="mentor-sim" disabled={disabled} onClick={() => { setErro(""); setPedido({ itens, fazer }); aoAbrir?.(true); }}>{rotulo}</button>{children}</div>;
  return <div className="mentor-confirma" role="group" aria-label="Confirmar com o mentor" ref={caixa}>
    <strong>Confirme o que vai mudar</strong>
    <ul>{pedido.itens.map((item) => <li key={item}>{item}</li>)}</ul>
    {erro && <p className="form-error" role="alert">{erro}</p>}
    <div className="mentor-botoes">
      <BotaoAcao className="mentor-sim" trava={trava} onErro={setErro} fazer={async () => { setErro(""); await pedido.fazer(); window.setTimeout(fechar, 900); }}>Confirmar</BotaoAcao>
      <button type="button" disabled={trava[0]} onClick={fechar}>Voltar</button>
    </div>
  </div>;
}
const textoDosCortes = (cortes, m) => cortes.map((corte) => `Limite de ${corte.nome} passa a ${m(corte.sugerido)} por mês.`);
const Barra = ({ pct, rotulo }) => <div className="goal-bar" role="img" aria-label={`${pct}% ${rotulo}`}><i style={{ width: `${pct}%` }} /></div>;

// ===== 1. Metas e reservas =====
// De cara só os dois botões. A sugestão do mentor aparece dentro do formulário, e nada é salvo sem o Confirmar.
// `aberto`: null ou { tipo: "meta" | "reserva", meta } (meta = a que já existe e está ganhando ou mudando o plano).
export function MentorMetas({ r, hoje, livreAgora, espera, goals, aberto, abrir, hideValues, currentUserId, onAceitar }) {
  const minha = goals.find((meta) => ehReserva(meta) && String(meta.createdBy || "") === String(currentUserId || ""));
  const alheia = !minha && goals.find(ehReserva);
  const [aviso, setAviso] = useState("");
  const caixa = useRef(null);
  useEffect(() => { if (aberto) { setAviso(""); caixa.current?.scrollIntoView({ block: "start" }); caixa.current?.focus({ preventScroll: true }); } }, [aberto]);
  // O cartão criado (ou mudado) aparece na tela com o gráfico.
  const concluir = (id, texto) => { abrir(null); setAviso(texto); window.setTimeout(() => document.querySelector(`[data-meta="${id}"]`)?.scrollIntoView({ block: "center" }), 60); };
  const comum = { r, hoje, livreAgora, espera, hideValues, onAceitar, concluir, cancelar: () => abrir(null) };
  return <div className="mentor-metas" ref={caixa} tabIndex={-1}>
    {!aberto && <div className="mentor-inicio">
      <button type="button" onClick={() => abrir({ tipo: "meta", meta: null })}><Target size={20} aria-hidden="true" />Criar meta</button>
      <button type="button" onClick={() => abrir({ tipo: "reserva", meta: minha || null })}><ShieldCheck size={20} aria-hidden="true" />{minha ? "Ajustar reserva de emergência" : "Criar reserva de emergência"}</button>
    </div>}
    {!aberto && aviso && <p className="mentor-feito" role="status">{aviso}</p>}
    {aberto?.tipo === "meta" && <FormMeta {...comum} meta={aberto.meta} />}
    {aberto?.tipo === "reserva" && (alheia ? <Bloco selo="RESERVA DE EMERGÊNCIA" parte="reserva"><p>Esta reserva é da outra pessoa do casal: só quem criou pode mudar.</p><div className="mentor-botoes"><button type="button" onClick={comum.cancelar}>Voltar</button></div></Bloco> : <FormReserva {...comum} meta={aberto.meta} />)}
  </div>;
}

// Campo de dinheiro com sugestão: com o olho fechado, a sugestão vale na conta mas não aparece escrita.
const Dinheiro = ({ rotulo, valor, sugerido, mudar, hideValues, ajuda }) => <label>{rotulo}<MoneyInput value={valor ?? (hideValues ? "" : decimal(sugerido))} placeholder={hideValues && sugerido > 0 ? "••••" : "R$ 0,00"} onValue={mudar} />{ajuda && <small className="mentor-ajuda">{ajuda}</small>}</label>;
function Lembrete({ quer, mudar, dia }) {
  return <fieldset className="mentor-lembrete"><legend>Quer um lembrete todo mês, até completar?</legend>
    <div className="mentor-botoes">{[[true, "Sim"], [false, "Não"]].map(([valor, nome]) => <button type="button" key={nome} aria-pressed={quer === valor} onClick={() => mudar(valor)}>{nome}</button>)}</div>
    <p role="status">{quer === null ? "" : quer ? `Combinado: o aviso aparece ao abrir o app, todo mês, a partir do dia ${dia}.` : "Tudo bem: sem lembrete."}</p>
  </fieldset>;
}
// O que o mentor diz sobre o valor por mês: se cabe na sobra, quanto aperta e onde cortar.
function Cabe({ r, p, espera, m, usar }) {
  if (!r) return <p>{espera}</p>;
  if (!r.suficiente) return <><SemDados r={r} /><p>Enquanto isso, você pode preencher os valores do seu jeito.</p></>;
  if (r.dividasNaFrente) return <PrimeiroDividas r={r} />;
  return <>
    <Conta linhas={[["Sua sobra segura livre", m(p.livre)], p.aceitos > 0 && ["Cortes que você já aceitou", m(p.aceitos)], p.aperta > 0 && ["Aperta", m(p.aperta)], p.aperta === 0 && ["Ainda fica livre", m(p.resta)]]} />
    <Cortes cortes={p.cortes} m={m} titulo="Para isso, corte aqui" />
    {p.excede > 0 && <p className="mentor-alerta">Esse valor passa em {m(p.excede)} do que a sua sobra e os cortes alcançam.</p>}
    {p.excede > 0 && p.possivel > 0 && usar && <div className="mentor-botoes"><button type="button" onClick={() => usar(p.possivel)}>Usar o possível: {m(p.possivel)} por mês</button></div>}
  </>;
}
const novoPedido = () => `mentor:${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`}`;

// Estado que os dois formulários dividem. Durante a confirmação o retrato fica congelado: salvar recarrega os dados e a conta não pode mudar debaixo do dedo.
function useFormulario({ r, meta }) {
  const [alvo, setAlvo] = useState(null), [mensal, setMensal] = useState(null), [separar, setSeparar] = useState(null);
  const [lembrete, setLembrete] = useState(() => (lerPlano(meta?.notes) ? Boolean(lerLembrete(meta.notes)) : null));
  const [dia] = useState(() => lerLembrete(meta?.notes) || Math.min(28, new Date().getDate()));
  const [pedido] = useState(novoPedido), [congelado, setCongelado] = useState(null), feito = useRef(null);
  return { alvo, setAlvo, mensal, setMensal, separar, setSeparar, lembrete, setLembrete, dia, pedido, feito, retrato: congelado ? congelado.r : r, confirmando: Boolean(congelado), aoAbrir: (aberta) => setCongelado(aberta ? { r } : null) };
}
function Fim({ f, criando, nome, guardado, tempo, alvo, porMes, separar, cortes, livreAgora, m, meta, onAceitar, concluir, cancelar, falta }) {
  const pronto = !falta && alvo > 0 && porMes > 0 && tempo.ate && tempo.falta > 0 && (!criando || separar > 0);
  const itens = pronto ? [`${nome}: guardar ${m(porMes)} por mês até ${mesAno(tempo.ate)}, para chegar a ${m(alvo)}.`, criando ? `Separar ${m(separar)} do seu saldo agora, para começar.` : "Nenhum dinheiro sai da conta agora.", ...textoDosCortes(cortes, m), f.lembrete ? `Lembrete todo mês, a partir do dia ${f.dia}, até completar.` : "Sem lembrete mensal."] : [];
  const fazer = async () => { f.feito.current = await onAceitar({ meta, nome, alvo, porMes, ate: tempo.ate, cortes, separar, lembrete: f.lembrete ? f.dia : null, pedido: f.pedido }); };
  // A confirmação fecha sozinha depois do "✓ Pronto"; só então o formulário dá lugar ao cartão com o gráfico.
  const aoAbrir = (aberta) => { if (!aberta && f.feito.current) return concluir(f.feito.current, `${nome}: ${criando ? "criada" : "plano salvo"}.${f.lembrete ? ` Lembrete todo mês, a partir do dia ${f.dia}.` : ""}`); f.aoAbrir(aberta); };
  const oQueFalta = falta || (!alvo ? "Diga o valor que quer juntar." : tempo.falta === 0 ? (criando ? "O valor separado agora já completa tudo. Diminua o valor a separar." : "Já está completa. Parabéns!") : !porMes ? "Diga quanto pode guardar por mês." : !tempo.ate ? "Com esse valor levaria mais de 50 anos. Aumente o valor por mês." : criando && !separar ? "Diga quanto separar agora, para começar." : "");
  return <>
    {!f.confirmando && <>
    {criando && livreAgora !== null && separar > Math.max(0, livreAgora) && <p className="mentor-alerta">O valor a separar agora passa do seu saldo livre, que é {m(Math.max(0, livreAgora))}.</p>}
    {pronto ? <p className="mentor-frase" role="status">Guardando <strong>{m(porMes)} por mês</strong>, completa em <strong>{meses(tempo.meses)}</strong> ({mesAno(tempo.ate)}).</p> : <p role="status">{oQueFalta}</p>}
    {guardado > 0 && !criando && <p>Já guardado: {m(guardado)}. Quando guardar mais, toque em Editar no cartão e some o valor.</p>}
    <Lembrete quer={f.lembrete} mudar={f.setLembrete} dia={f.dia} />
    </>}
    <Aceitar aoAbrir={aoAbrir} rotulo={criando ? `Criar ${meta === null && ehReserva({ description: nome }) ? "reserva" : "meta"}` : "Salvar plano"} disabled={!pronto} itens={itens} fazer={fazer}><button type="button" onClick={cancelar}>Cancelar</button></Aceitar>
  </>;
}

function FormMeta({ r: atual, hoje, livreAgora, espera, meta, hideValues, onAceitar, concluir, cancelar }) {
  const m = emReais(hideValues), f = useFormulario({ r: atual, meta }), r = f.retrato;
  const aceito = lerPlano(meta?.notes), [nome, setNome] = useState(meta?.description || ""), [ate, setAte] = useState(aceito?.ate > hoje ? aceito.ate : null);
  const alvo = f.alvo === null ? centavos(meta?.goalTarget) : centavos(f.alvo), guardado = centavos(meta?.amount);
  // Dois jeitos de dizer o plano: a data calcula o valor por mês, e o valor por mês calcula a data. Vale o último que a pessoa mexeu.
  const data = ate || somaMeses(hoje, 12), prazo = distancia(hoje, data), pedido = f.mensal === null ? null : centavos(f.mensal);
  const primeira = meta ? 0 : f.separar !== null ? centavos(f.separar) : Math.min(pedido ?? Math.ceil(alvo / (prazo + 1)), Math.max(0, livreAgora ?? 0), Math.max(0, alvo - 1));
  const porMes = pedido ?? Math.ceil(Math.max(0, alvo - guardado - primeira) / prazo);
  const tempo = tempoPara({ alvo, guardado: guardado + primeira, porMes, hoje }), p = caberNaSobra(r, meta?._id, porMes);
  const chegada = pedido === null ? data : tempo.ate || "", opcoes = Array.from({ length: 60 }, (_, i) => somaMeses(hoje, i + 1));
  return <Bloco selo={meta ? "PLANO DA META" : "CRIAR META"} parte="meta">
    {!f.confirmando && <>
      <div className="mentor-campos">
        {meta ? <p className="mentor-frase"><strong>{meta.description}</strong></p> : <label>Nome da meta<input value={nome} onChange={(event) => setNome(event.target.value)} placeholder="Ex: viagem, casa, carro" maxLength={160} /></label>}
        <Dinheiro rotulo="Valor da meta" valor={f.alvo} sugerido={alvo} mudar={f.setAlvo} hideValues={hideValues} />
        {!meta && <Dinheiro rotulo="Separar agora" valor={f.separar} sugerido={primeira} mudar={f.setSeparar} hideValues={hideValues} ajuda="Sai do saldo livre e vira o começo da meta." />}
        <label>Até quando<select value={chegada} onChange={(event) => { setAte(event.target.value); f.setMensal(null); }}>{(chegada && !opcoes.includes(chegada) ? [...opcoes, chegada] : opcoes).map((chave) => <option key={chave} value={chave}>{mesAno(chave)}</option>)}{!chegada && <option value="">Sem previsão</option>}</select></label>
        <Dinheiro rotulo="Quanto pode guardar por mês" valor={f.mensal} sugerido={porMes} mudar={f.setMensal} hideValues={hideValues} />
      </div>
      {alvo > 0 && porMes > 0 && <Cabe r={r} p={p} espera={espera} m={m} usar={(valor) => f.setMensal(decimal(valor))} />}
    </>}
    <Fim f={f} criando={!meta} nome={meta?.description || nome.trim()} falta={meta || nome.trim() ? "" : "Dê um nome para a meta."} {...{ guardado, tempo, alvo, porMes, livreAgora, m, onAceitar, concluir, cancelar }} meta={meta} separar={primeira} cortes={p.cortes} />
  </Bloco>;
}

function FormReserva({ r: atual, hoje, livreAgora, espera, meta, hideValues, onAceitar, concluir, cancelar }) {
  const m = emReais(hideValues), f = useFormulario({ r: atual, meta }), r = f.retrato;
  const aceito = lerPlano(meta?.notes), base = r ? planoDaReserva(r) : {};
  const alvo = f.alvo === null ? centavos(meta?.goalTarget) || base.sugerido || 0 : centavos(f.alvo), guardado = meta ? centavos(meta.amount) : 0;
  const sugestao = r ? planoDaReserva(r, { alvo }).porMes || 0 : 0, porMes = f.mensal === null ? aceito?.porMes || sugestao : centavos(f.mensal);
  const primeira = meta ? 0 : f.separar !== null ? centavos(f.separar) : Math.min(porMes, Math.max(0, livreAgora ?? 0), Math.max(0, alvo - 1));
  const tempo = tempoPara({ alvo, guardado: guardado + primeira, porMes, hoje }), p = caberNaSobra(r, meta?._id, porMes);
  return <Bloco selo="RESERVA DE EMERGÊNCIA" parte="reserva">
    {!f.confirmando && <>
      {base.sugerido ? <p className="mentor-frase">Sugestão: <strong>{m(base.sugerido)}</strong>, que são 6 meses das suas despesas essenciais ({m(base.essenciais)} por mês).</p> : r && <p>Lance suas despesas essenciais do mês (moradia, mercado, transporte, saúde) para o mentor sugerir o valor. Se já souber, preencha abaixo.</p>}
      <div className="mentor-campos">
        <Dinheiro rotulo="Quanto guardar no total" valor={f.alvo} sugerido={alvo} mudar={f.setAlvo} hideValues={hideValues} />
        <Dinheiro rotulo="Quanto pode guardar por mês" valor={f.mensal} sugerido={porMes} mudar={f.setMensal} hideValues={hideValues} />
        {!meta && <Dinheiro rotulo="Separar agora" valor={f.separar} sugerido={primeira} mudar={f.setSeparar} hideValues={hideValues} ajuda="Sai do saldo livre e vira o começo da reserva." />}
      </div>
      <Cabe r={r} p={p} espera={espera} m={m} usar={(valor) => f.setMensal(decimal(valor))} />
      {base.etapas && <><p className="mentor-sub">O plano, uma etapa de cada vez</p>
        <ul className="mentor-etapas">{base.etapas.map((etapa) => { const chega = tempoPara({ alvo: etapa.valor, guardado: guardado + primeira, porMes, hoje }); return <li key={etapa.meses} className={base.etapa === etapa ? "atual" : undefined}><span>{meses(etapa.meses)} de despesas</span><span>{m(etapa.valor)}</span><small>{!chega.falta ? "Completa" : chega.ate ? `Chega em ${mesAno(chega.ate)}` : "Sem previsão"}</small></li>; })}</ul></>}
    </>}
    <Fim f={f} criando={!meta} nome={meta?.description || "Reserva de emergência"} {...{ guardado, tempo, alvo, porMes, livreAgora, m, onAceitar, concluir, cancelar }} meta={meta} separar={primeira} cortes={p.cortes} />
  </Bloco>;
}

// ===== 2. Posso comprar? =====
export const VEREDITOS = { da: "Dá", aperta: "Dá, mas aperta", nao: "Agora não" };
export function MentorCompra({ r, v, parcelas, hideValues, onGuardar, onComprar, onFechar }) {
  const m = emReais(hideValues);
  if (!v.veredito) return <Bloco selo="POSSO COMPRAR?" parte="comprar" escuro><SemDados r={r} /><div className="mentor-botoes"><button type="button" onClick={onFechar}>Agora não</button></div></Bloco>;
  const porque = {
    folga: `A parcela de ${m(v.parcela)} cabe na sua sobra livre, com folga.`,
    metade: `A parcela de ${m(v.parcela)} cabe, mas leva mais da metade da sua sobra livre.`,
    meses: `A parcela de ${m(v.parcela)} cabe neste mês, mas aperta nos próximos pelo que já está lançado.`,
    saldo: "À vista não cabe na sobra de um mês, mas cabe no dinheiro livre que você já tem no saldo.",
    sobra: `A parcela de ${m(v.parcela)} passa ${m(v.passa)} da sua sobra livre.`,
    caixa: `Faltariam ${m(v.faltaCaixa)} no saldo para pagar as contas do mês e a primeira parcela.`,
    dividas: r.ativas.length ? "Você tem dívida ativa, e a sua sobra vai para ela primeiro." : "Seu saldo está negativo, e a sua sobra vai para ele primeiro.",
  }[v.motivo];
  return <Bloco selo={VEREDITOS[v.veredito].toUpperCase()} parte="comprar" escuro>
    <p className="mentor-frase">{porque}</p>
    <Conta linhas={[[parcelas > 1 ? "Parcela por mês" : "Valor à vista", m(v.parcela)], ["Sobra segura livre", m(v.livre)], v.motivo !== "dividas" && ["Para a reserva e as metas iria", `de ${m(v.livre)} para ${m(v.depois)}`, true]]} />
    {v.guardar ? <p>Para comprar sem dívida nova: guarde <strong>{m(v.guardar.porMes)} por mês</strong> e pague à vista em <strong>{meses(v.guardar.meses)}</strong> ({mesAno(v.guardar.ate)}). Ainda ficam {m(v.guardar.reserva)} por mês para a reserva.</p> : <p>Hoje não há sobra livre para guardar para esta compra.</p>}
    <div className="mentor-botoes">
      {v.guardar && <button type="button" className="mentor-sim" onClick={onGuardar}>Guardar pra comprar</button>}
      <button type="button" onClick={onComprar}>Comprar mesmo assim</button>
      <button type="button" onClick={onFechar}>Agora não</button>
    </div>
  </Bloco>;
}

// ===== 3. Limites por categoria =====
export function MentorLimites({ r, hideValues, onLimites, onAjustar }) {
  const m = emReais(hideValues), avisos = avisosDeLimite(r), [congelados, setCongelados] = useState(null), cortes = congelados || r.cortes, total = cortes.reduce((valor, corte) => valor + corte.libera, 0);
  return <>
    {avisos.map((aviso) => <section key={aviso.nome} className={`mentor mentor-aviso${aviso.passou ? " passou" : ""}`} aria-label={`Mentor: aviso de ${aviso.nome}`}>
      <p className="mentor-selo"><Sparkles size={16} aria-hidden="true" />MENTOR · {aviso.passou ? "PASSOU DO LIMITE" : "PERTO DO LIMITE"}</p>
      <p className="mentor-frase">{aviso.passou ? <><strong>{aviso.nome}</strong> passou {m(aviso.passou)} do limite. Para a reserva do mês ficar inteira, segure {m(aviso.passou)} em outros gastos até {aviso.ultimoDia}.</>
        : aviso.resta ? <><strong>{aviso.nome}</strong> já usou {aviso.pct}% do limite. Gaste no máximo {m(aviso.resta)} até {aviso.ultimoDia} para a reserva do mês ficar inteira.</>
        : <><strong>{aviso.nome}</strong> chegou no limite. Segure novos gastos até {aviso.ultimoDia} para a reserva do mês ficar inteira.</>}</p>
      <div className="mentor-botoes"><button type="button" onClick={() => onAjustar(aviso)}>Ajustar limite</button></div>
    </section>)}
    <Bloco selo="LIMITES SUGERIDOS" parte="limites">
      {cortes.length ? <>
        <p>Pelo que você gasta por mês em categorias não essenciais{r.mesesUsados ? ` (média de ${meses(r.mesesUsados)})` : " (neste mês)"}:</p>
        <ul className="mentor-limites">{cortes.map((corte) => <li key={corte.nome}><strong>{corte.nome}</strong><span>hoje {m(corte.hoje)}/mês, limite sugerido {m(corte.sugerido)}</span><Barra pct={Math.round((corte.sugerido / corte.hoje) * 100)} rotulo="do gasto de hoje" /><b>libera {m(corte.libera)}</b></li>)}</ul>
        <Conta linhas={[["Total liberado por mês", m(total), true]]} />
        <p>É daqui que saem os cortes dos outros planos: o mesmo valor, contado uma vez só.</p>
        <Aceitar rotulo="Aceitar limites" aoAbrir={(aberta) => setCongelados(aberta ? r.cortes : null)} itens={textoDosCortes(cortes, m)} fazer={() => onLimites(cortes)}><button type="button" onClick={() => onAjustar({ nome: cortes[0].nome, limite: cortes[0].sugerido })}>Ajustar valor</button></Aceitar>
      </> : <p>{r.aceitos > 0 ? "Seus limites já cobrem os cortes que o mentor sugeriria." : r.suficiente ? "Nenhum gasto não essencial grande o bastante para cortar agora." : "Lance suas despesas do mês por categoria para o mentor sugerir limites."}</p>}
    </Bloco>
  </>;
}

// ===== 4. Resumo do mês =====
export function MentorResumo({ r, hideValues, irPara }) {
  const m = emReais(hideValues), passo = proximoPasso(r);
  const frase = {
    "sem-dados": null,
    dividas: passo.aceito ? <>Próximo passo: pagar <strong>{m(passo.valor)}</strong> do seu plano das dívidas neste mês.</> : passo.valor ? <>Próximo passo: usar a sobra de <strong>{m(passo.valor)}</strong> nas dívidas. Reserva e metas vêm depois.</> : <>Próximo passo: olhar as dívidas. Neste mês ainda não há sobra para elas.</>,
    saldo: passo.valor ? <>Próximo passo: usar a sobra de <strong>{m(passo.valor)}</strong> para tirar o saldo do negativo.</> : <>Seu saldo está negativo e não há sobra neste mês. Comece pelos cortes em Limites por categoria.</>,
    "sem-sobra": <>As despesas passam <strong>{m(passo.valor)}</strong> das receitas. Comece pelos cortes em Limites por categoria.</>,
    reserva: passo.aceito ? <>Próximo passo: separar <strong>{m(passo.valor)}</strong> na reserva, como no seu plano.</> : <>Próximo passo: levar a sobra de <strong>{m(passo.valor)}</strong> para a reserva de emergência.</>,
    prometida: <>A sobra de <strong>{m(passo.valor)}</strong> já está toda nos planos que você aceitou.</>,
    metas: <>Reserva completa. Próximo passo: levar a sobra livre de <strong>{m(passo.valor)}</strong> para as suas metas.</>,
  }[passo.passo];
  const destino = passo.passo === "dividas" ? ["#plano-dividas", "Ver o plano das dívidas"] : ["reserva", "metas"].includes(passo.passo) ? ["#metas-reservas", "Ver o plano"] : ["saldo", "sem-sobra"].includes(passo.passo) ? [".category-limits", "Ver os cortes"] : null;
  return <Bloco selo="RESUMO DO MÊS" parte="resumo">
    {!r.suficiente ? <SemDados r={r} /> : <>
      <Conta linhas={[["Receitas", m(r.atual.receitas)], ["Essenciais", m(r.atual.essenciais)], ["Outros gastos", m(r.atual.outros)], ["Sobra segura", m(r.segura), true]]} />
      <p className="mentor-nota">{r.mesesUsados ? `A sobra segura é a menor entre a deste mês e a média de ${meses(r.mesesUsados)} anterior${r.mesesUsados > 1 ? "es" : ""}.` : "A sobra segura é a deste mês, pelo que já está lançado."}{r.ativas.length ? " Parcelas de dívida ficam fora desta conta." : ""}</p>
      <p className="mentor-frase">{frase}</p>
      {destino && <div className="mentor-botoes"><button type="button" onClick={() => irPara(destino[0])}>{destino[1]}</button></div>}
    </>}
  </Bloco>;
}

// ===== 5. Sair das dívidas (só no vermelho; quem decide é o Planejamento) =====
export function MentorDividas({ r, hideValues, busy, adicionar, onAceitar }) {
  const m = emReais(hideValues);
  const [valor, setValor] = useState(null), [prazo, setPrazo] = useState(null), [ajustando, setAjustando] = useState(false), [confirmando, setConfirmando] = useState(false);
  const campo = useRef(null);
  useEffect(() => { if (ajustando) campo.current?.querySelector("input")?.focus(); }, [ajustando]);
  const aceito = r.aceitoDividas, p = planoDasDividas(r, valor === null ? aceito || 0 : centavos(valor)), temDivida = p.fila.length > 0;
  const mostraPlano = aceito !== null && !ajustando && !confirmando;
  const mudarPrazo = (texto) => { setPrazo(texto); const n = Math.floor(Number(texto)); if (n >= 1 && n <= 600) setValor(decimal(valorParaQuitar(p.fila, n))); };
  return <Bloco selo="SAIR DO VERMELHO" parte="dividas">
    {r.saldo < 0 && <p className="mentor-frase">Seu saldo está em <strong>{m(r.saldo)}</strong>.</p>}
    {temDivida && <Conta linhas={[["Total em dívidas", m(p.total), true], ["Dívidas ativas", p.fila.length], ["Em atraso", p.atrasadas]]} />}
    {!r.suficiente ? <SemDados r={r} /> : !p.valor ? <p>Hoje não há sobra nem corte possível para montar o plano. Negociar juros e parcelas é o melhor primeiro passo.</p> : <>
      <p className="mentor-frase">{mostraPlano ? <strong>Plano aceito: </strong> : null}{temDivida ? <>Pagando <strong>{m(p.valor)} por mês</strong>, {p.meses ? <>você quita tudo em <strong>{meses(p.meses)}</strong> ({mesAno(p.ate)}).</> : "os juros crescem mais que o pagamento: sem previsão de quitação."}</> : <>Com <strong>{m(p.valor)} por mês</strong>, o saldo volta para o azul em <strong>{meses(p.meses)}</strong>.</>}</p>
      {!mostraPlano && <><Conta linhas={[["Sobra do mês antes das dívidas", m(p.sobra)], p.liberado > 0 && ["Cortes sugeridos", m(p.liberado)]]} /><Cortes cortes={p.cortes} m={m} /></>}
      {p.semJuros > 0 && <p className="mentor-nota">Previsão provisória: {p.semJuros === 1 ? "há 1 dívida" : `há ${p.semJuros} dívidas`} sem juros informados.</p>}
    </>}
    {temDivida && <><p className="mentor-sub">Ordem de ataque, da mais cara para a menor</p><ol className="mentor-fila">{p.fila.map((divida) => <li key={divida.id}><strong>{divida.name}</strong><span>{divida.interestRateMonthly == null ? "juros não informados" : `${String(divida.interestRateMonthly).replace(".", ",")}% ao mês`}{divida.isOverdue ? " · em atraso" : ""}</span><b>{m(divida.currentBalance)}</b></li>)}</ol></>}
    {temDivida && r.suficiente && (ajustando || (!hideValues && !mostraPlano)) && <div className="mentor-campos" ref={campo}>
      <label>Valor por mês<MoneyInput value={valor ?? decimal(p.valor)} onValue={(texto) => { setValor(texto); setPrazo(null); }} /></label>
      <label>Quitar em (meses)<input type="number" inputMode="numeric" min="1" max="600" value={prazo ?? p.meses ?? ""} onChange={(event) => mudarPrazo(event.target.value)} /></label>
    </div>}
    {p.excede > 0 && !mostraPlano && <p className="mentor-alerta">Esse valor passa em {m(p.excede)} do que a sua sobra e os cortes alcançam. Você pode aceitar, mas confira se consegue pagar.</p>}
    {p.abaixoDosMinimos && <p className="mentor-alerta">O valor não cobre as parcelas mínimas, que somam {m(p.minimos)} por mês.</p>}
    {temDivida && r.suficiente && !mostraPlano && p.valor > 0 ? <Aceitar disabled={busy} aoAbrir={setConfirmando} itens={[`Pagar ${m(p.valor)} por mês nas dívidas${p.ate ? `, com previsão de quitar em ${mesAno(p.ate)}` : ""}.`, ...textoDosCortes(p.cortes, m), "Nenhum pagamento é feito agora: ele continua sendo lançado por você."]} fazer={async () => { await onAceitar(p); setAjustando(false); setValor(null); setPrazo(null); }}>{!ajustando && <button type="button" onClick={() => setAjustando(true)}>Ajustar valor</button>}</Aceitar>
      : mostraPlano && <div className="mentor-botoes"><button type="button" onClick={() => setAjustando(true)}>Ajustar valor</button></div>}
    <div className="mentor-botoes"><button type="button" disabled={busy} onClick={adicionar}>+ Adicionar dívida que falta</button></div>
  </Bloco>;
}
