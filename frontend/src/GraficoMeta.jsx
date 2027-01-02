import { comOlho } from "./brl.js";
import { distancia, evolucaoDaMeta, lerLembrete, reais } from "./mentor.js";

// Evolução da meta ou da reserva: linha cheia = o que já foi guardado de verdade; tracejada = o caminho do plano aceito.
const curto = (chave) => `${chave.slice(5)}/${chave.slice(0, 4)}`;
export default function GraficoMeta({ meta, hoje, hideValues }) {
  const formato = comOlho(hideValues), m = (centavos) => formato(reais(centavos));
  const { pontos, alvo, ate, fim } = evolucaoDaMeta(meta, hoje), dia = lerLembrete(meta.notes);
  const inicio = pontos[0].mes, largura = Math.max(1, distancia(inicio, fim)), teto = Math.max(alvo, ...pontos.map((ponto) => ponto.valor), 1);
  const x = (mes) => (distancia(inicio, mes) / largura) * 100, y = (valor) => 100 - (valor / teto) * 100;
  const linha = pontos.map((ponto, i) => `${i ? "L" : "M"}${x(ponto.mes)} ${y(ponto.valor)}`).join(" "), ultimo = pontos.at(-1);
  const resumo = `Evolução de ${meta.description}: ${m(ultimo.valor)} guardados de ${m(alvo)}${ate ? `, com previsão de completar em ${curto(ate)}` : ""}`;
  return <figure className="meta-grafico">
    <figcaption><strong>Evolução</strong><span>Meta {m(alvo)}</span></figcaption>
    <div className="meta-tela" role="img" aria-label={resumo}>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {[0, 25, 50, 75].map((altura) => <line key={altura} x1="0" x2="100" y1={100 - altura} y2={100 - altura} className="grade" />)}
        <line x1="0" x2="100" y1={y(alvo)} y2={y(alvo)} className="alvo" />
        {pontos.length > 1 && <path d={`${linha} L${x(ultimo.mes)} 100 L0 100 Z`} className="area" />}
        {ate && <path d={`M${x(ultimo.mes)} ${y(ultimo.valor)} L100 ${y(alvo)}`} className="plano" />}
        {pontos.length > 1 && <path d={linha} className="guardado" />}
      </svg>
      {pontos.map((ponto) => <i key={ponto.mes} className={ponto === ultimo ? "agora" : undefined} style={{ left: `${x(ponto.mes)}%`, top: `${y(ponto.valor)}%` }} title={`${curto(ponto.mes)}: ${m(ponto.valor)}`} />)}
      {ate && <i className="chegada" style={{ left: "100%", top: `${y(alvo)}%` }} title={`${curto(ate)}: ${m(alvo)}`} />}
    </div>
    <div className="meta-eixo"><span>{curto(inicio)}</span>{fim !== inicio && <span>{curto(fim)}</span>}</div>
    <div className="meta-legenda"><span className="l-guardado">Guardado</span>{ate && <span className="l-plano">Caminho do plano</span>}</div>
    {ate && <p>No ritmo do plano, completa em <b>{curto(ate)}</b>.</p>}
    {pontos.length > 1 && <details><summary>Ver mês a mês</summary><ul>{pontos.map((ponto) => <li key={ponto.mes}><span>{curto(ponto.mes)}</span><b>{m(ponto.valor)}</b></li>)}</ul></details>}
    {dia && ultimo.valor < alvo && <p>Lembrete todo mês, a partir do dia {dia}.</p>}
  </figure>;
}
