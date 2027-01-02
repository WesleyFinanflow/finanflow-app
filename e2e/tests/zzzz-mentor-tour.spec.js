import { test, expect } from "@playwright/test";
import fs from "node:fs";
import { actor, useActor, call, transaction, month } from "../financial-fixtures.js";
import { varredura } from "../botoes.js";
import { ilegiveis } from "../contraste.js";
// Mentor dentro do Planejamento e tour de 6 telas. Contas descartáveis "mentor", "mentormeta", "mentorverm" e "mentorvazio" (server.mjs).
// Números da base: entra 5.000, sai 3.000 de essenciais e 670 de não essenciais → sobra segura de 1.330 por mês.
const GASTOS = [["Moradia", 1800], ["Alimentação", 900], ["Transporte", 300], ["Fast-food", 320], ["Lazer", 250], ["Assinaturas", 100]];
const nbsp = (texto) => texto.replace(/R\$ /g, "R$\u00a0");
const mesMais = (n) => { const [a, m] = month().split("-").map(Number), d = new Date(a, m - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`; };
const rota = (eu, resto) => `/api/spaces/${eu.spaceId}/${resto}`;
async function lancar(page, eu, extra) {
 const r = await call(page.request, rota(eu, "transactions"), transaction({ status: "pago", date: `${month()}-01`, ...extra }));
 expect(r.status, JSON.stringify(r.body)).toBe(201);
}
async function semear(page, eu) {
 for (const n of [-3, -2, -1, 0]) {
  const date = `${mesMais(n)}-01`;
  await lancar(page, eu, { type: "receita", category: "Salário", description: "Salário", amount: 5000, date });
  for (const [category, amount] of GASTOS) await lancar(page, eu, { category, description: category, amount, date });
 }
}
async function planejar(page, info) {
 await page.addLocatorHandler(page.getByRole("button", { name: "Fechar lembrete", exact: true }), async (x) => { await x.click(); });
 await page.goto("/");
 await expect(page.locator(".hero").first()).toBeVisible();
 await abrirPlanejamento(page, info);
}
async function abrirPlanejamento(page, info) {
 if (info.project.name === "desktop") await page.locator(".sidebar-nav").getByRole("button", { name: "Planejamento", exact: true }).click();
 else {
  await page.getByRole("button", { name: "Novo: abrir atalhos", exact: true }).click();
  await page.getByRole("menuitem", { name: "Planejamento" }).or(page.locator(".leque button", { hasText: "Planejamento" })).first().click();
 }
}
const bloco = (page, selo) => page.getByRole("region", { name: `Mentor: ${selo}`, exact: true });
async function dinheiro(campo, valor) { await campo.click(); for (let i = 0; i < 12; i++) await campo.press("Backspace"); await campo.pressSequentially(String(Math.round(valor * 100))); }
// A parte inteira da tela, com a janela alta para a barra de baixo não tapar; confere corte e leitura nos dois tamanhos.
async function conferir(page, info, alvo, nome) {
 const antes = page.viewportSize();
 const semBarras = await page.addStyleTag({ content: "header.topbar, nav, .mobile-nav { visibility: hidden !important; }" });
 await page.setViewportSize({ width: info.project.name === "mobile" ? 400 : 1280, height: 2600 });
 await alvo.scrollIntoViewIfNeeded();
 await page.waitForTimeout(400);
 const cortados = await alvo.evaluate((raiz) => [...raiz.querySelectorAll(".mentor, .mentor *")].filter((e) => e.clientWidth && getComputedStyle(e).display !== "inline" && !/^(INPUT|SELECT|svg)$/.test(e.tagName) && e.scrollWidth > e.clientWidth + 1).map((e) => `${e.tagName}.${e.className}: ${e.textContent.slice(0, 40)}`));
 expect(cortados, `${nome}: texto cortado`).toEqual([]);
 expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `${nome}: rolagem para o lado`).toBeLessThanOrEqual(0);
 for (const m of await alvo.locator(".mentor").all()) expect(await ilegiveis(m), `${nome}: letra difícil de ler`).toEqual([]);
 if (process.env.PRINTS_DIR) { fs.mkdirSync(process.env.PRINTS_DIR, { recursive: true }); await alvo.screenshot({ path: `${process.env.PRINTS_DIR}/${info.project.name === "mobile" ? "celular" : "pc"}-${nome}.png` }); }
 await semBarras.evaluate((e) => e.remove());
 await page.setViewportSize(antes);
}

// A tela como a pessoa vê, no tamanho do aparelho (400 e 1280).
async function tela(page, info, nome) {
 if (!process.env.PRINTS_DIR) return;
 const antes = page.viewportSize(), cel = info.project.name === "mobile";
 await page.setViewportSize(cel ? { width: 400, height: 860 } : { width: 1280, height: 800 });
 await page.waitForTimeout(600);
 fs.mkdirSync(process.env.PRINTS_DIR, { recursive: true });
 await page.screenshot({ path: `${process.env.PRINTS_DIR}/${cel ? "celular" : "pc"}-${nome}.png` });
 await page.setViewportSize(antes);
}

test("mentor: plano da meta com cortes, limites, resumo e olho", async ({ page, context }, info) => {
 test.setTimeout(120000);
 const eu = await actor(info.project.name, "mentor"), v = varredura(page, info);
 await useActor(context, eu);
 await semear(page, eu);
 await lancar(page, eu, { type: "meta", category: "Planejamento", description: "Viagem", amount: 1000, goalTarget: 19000 });
 expect((await call(page.request, rota(eu, "category-limits"), { category: "Transporte", limit: 310 }, "PUT")).status).toBe(200);
 await planejar(page, info);
 const meta = bloco(page, "PLANO DA META"), metas = page.locator("#metas-reservas"), limites = page.locator(".category-limits");
 // De cara: a meta que já existe mostra só o progresso; nenhum plano nem valor sugerido.
 const viagem = page.locator(".goal-card", { hasText: "Viagem" });
 await expect(viagem).toContainText("5%");
 await expect(page.locator(".mentor-inicio button")).toHaveText(["Criar meta", "Criar reserva de emergência"]);
 await expect(metas.locator(".mentor")).toHaveCount(0);
 await expect(page.locator("#plano-dividas"), "fora do vermelho não existe parte de dívidas").toHaveCount(0);
 await expect(page.getByText(/sair das dívidas|Plano para sair/i)).toHaveCount(0);
 // Resumo: a sobra aparece uma vez só, com os números lançados.
 const resumo = bloco(page, "RESUMO DO MÊS");
 for (const texto of ["R$ 5.000,00", "R$ 3.000,00", "R$ 670,00", "R$ 1.330,00"]) await expect(resumo).toContainText(nbsp(texto));
 await expect(resumo).toContainText("para a reserva de emergência");
 // Limites: sugestão, total liberado e aviso de perto do limite.
 await expect(bloco(page, "LIMITES SUGERIDOS")).toContainText(nbsp("Total liberado por mêsR$ 250,00"));
 await expect(bloco(page, "aviso de Transporte")).toContainText(nbsp("já usou 97% do limite. Gaste no máximo R$ 10,00"));
 await conferir(page, info, limites, "mentor-4-limites");
 await conferir(page, info, page.locator("section", { has: resumo }).last(), "mentor-5-resumo");
 // Aceitar: nada grava antes do Confirmar; com erro, a mensagem aparece e dá para repetir.
 const escritas = [];
 page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/") && r.method() !== "GET") escritas.push(r.method()); });
 // O plano só aparece quando a pessoa pede, no cartão da meta.
 await viagem.getByRole("button", { name: "Montar plano" }).click();
 await expect(meta).toContainText(nbsp("Guardando R$ 1.500,00 por mês, completa em 12 meses"));
 await expect(meta).toContainText(nbsp("ApertaR$ 170,00"));
 await expect(meta).toContainText(nbsp("Fast-food: de R$ 320,00 para R$ 200,00 (libera R$ 120,00)"));
 await conferir(page, info, metas, "mentor-1-meta");
 await meta.getByRole("button", { name: "Salvar plano" }).click();
 const confirma = meta.getByRole("group", { name: "Confirmar com o mentor" });
 await expect(confirma).toContainText(nbsp("Limite de Fast-food passa a R$ 200,00 por mês."));
 expect(escritas).toEqual([]);
 await v.falha("Mentor · Salvar plano da meta", confirma.getByRole("button", { name: "Confirmar" }), { url: /\/transactions\/[a-f0-9]+$/, metodo: "PUT" });
 await v.aciona("Mentor · Salvar plano da meta", confirma.getByRole("button", { name: "Confirmar" }), { url: /\/transactions\/[a-f0-9]+$/, metodo: "PUT", enquanto: () => expect(confirma.getByRole("button", { name: "Voltar" }), "não dá para fechar no meio do salvamento").toBeDisabled() });
 await expect(meta, "o formulário dá lugar ao cartão").toHaveCount(0);
 await expect(viagem.locator(".meta-grafico")).toBeVisible();
 await expect(viagem).toContainText(nbsp("Plano: R$ 1.500,00 por mês até"));
 await expect(bloco(page, "aviso de Fast-food")).toContainText(nbsp("passou R$ 120,00 do limite"));
 const gravados = (await call(page.request, rota(eu, "category-limits"))).body.limits;
 expect(Object.fromEntries(gravados.map((l) => [l.category, l.limit]))).toEqual({ Transporte: 310, "Fast-food": 200, Lazer: 160 });
 await conferir(page, info, metas, "mentor-1-meta-aceita");
 // Ajustar limite pelo aviso: abre preenchido e muda de verdade.
 await bloco(page, "aviso de Transporte").getByRole("button", { name: "Ajustar limite" }).click();
 await expect(limites.getByLabel("Categoria")).toHaveValue("Transporte");
 await dinheiro(limites.locator("[data-money-input]"), 500);
 await limites.getByRole("button", { name: "Salvar limite" }).click();
 await expect(bloco(page, "aviso de Transporte")).toHaveCount(0);
 // O plano fica na conta: vale depois de recarregar.
 await page.reload();
 await abrirPlanejamento(page, info);
 await expect(viagem).toContainText("Plano:");
 // Olho fechado: nenhum valor no mentor, no gráfico nem nos campos.
 await page.getByRole("button", { name: "Ocultar valores" }).first().click();
 await viagem.getByRole("button", { name: "Ajustar plano" }).click();
 await expect(meta).toContainText("••••");
 for (const campo of await meta.locator("[data-money-input]").all()) await expect(campo).toHaveValue("");
 expect(await viagem.locator(".meta-tela").getAttribute("aria-label")).not.toMatch(/R\$\s?\d/);
 for (const texto of await page.locator(".mentor, .meta-grafico").allInnerTexts()) expect(texto).not.toMatch(/R\$\s?-?\d/);
});

test("mentor: reserva em etapas e Posso comprar nos três casos", async ({ page, context }, info) => {
 test.setTimeout(120000);
 const eu = await actor(info.project.name, "mentormeta"), v = varredura(page, info);
 await useActor(context, eu);
 await semear(page, eu);
 await planejar(page, info);
 const painel = page.locator("section.purchase-check"), resultado = painel.getByRole("region", { name: "Resultado da análise de compra" });
 const analisar = async (item, total, parcelas) => {
  await painel.getByLabel("O que você quer comprar").fill(item);
  await dinheiro(painel.getByLabel("Valor do item"), total);
  await painel.getByLabel("Em quantas parcelas").fill(String(parcelas));
  await painel.getByRole("button", { name: "Analisar compra" }).click();
 };
 const escritas = [], anota = (r) => { if (new URL(r.url()).pathname.startsWith("/api/") && r.method() !== "GET") escritas.push(r.method()); };
 page.on("request", anota);
 await analisar("Televisão", 2400, 12);
 await expect(painel.locator(".pc-parcelas")).toHaveText(nbsp("12x de R$ 200,00"));
 await expect(bloco(page, "DÁ")).toContainText(nbsp("de R$ 1.330,00 para R$ 1.130,00"));
 await conferir(page, info, painel, "mentor-3-comprar-da");
 await analisar("Moto", 6000, 6);
 await expect(bloco(page, "DÁ, MAS APERTA")).toBeVisible();
 await conferir(page, info, painel, "mentor-3-comprar-aperta");
 await analisar("Carro", 12000, 2);
 await expect(bloco(page, "AGORA NÃO")).toContainText(nbsp("passa R$ 4.670,00 da sua sobra livre"));
 await expect(resultado).toContainText("não impede a compra");
 await conferir(page, info, painel, "mentor-3-comprar-agora-nao");
 await bloco(page, "AGORA NÃO").getByRole("button", { name: "Agora não" }).click();
 await expect(resultado).toHaveCount(0);
 expect(escritas, "analisar e fechar não grava nada").toEqual([]);
 page.off("request", anota);
 // Reserva: 6 × 3.000, etapas e aceite com efeito na lista de metas.
 const reserva = bloco(page, "RESERVA DE EMERGÊNCIA"), metas = page.locator("#metas-reservas");
 await expect(metas).not.toContainText(nbsp("18.000,00"));
 await page.evaluate(() => window.scrollTo(0, 0));
 await tela(page, info, "mentor-0-de-cara");
 await page.getByRole("button", { name: "Criar reserva de emergência" }).click();
 await expect(reserva).toContainText(nbsp("Sugestão: R$ 18.000,00"));
 const mensal = reserva.getByLabel("Quanto pode guardar por mês");
 await expect(mensal).toHaveValue(/1\.330,00/);
 await expect(reserva).toContainText("completa em 13 meses");
 await tela(page, info, "mentor-2-reserva-tela");
 // Recalcula enquanto digita, e avisa quando passa da sobra e dos cortes.
 await dinheiro(mensal, 3000);
 await expect(reserva).toContainText("completa em 5 meses");
 await expect(reserva.locator(".mentor-alerta")).toContainText("do que a sua sobra e os cortes alcançam");
 await reserva.getByRole("button", { name: /^Usar o possível/ }).click();
 await expect(mensal).toHaveValue(/1\.580,00/);
 await dinheiro(mensal, 1000);
 await expect(reserva).toContainText("completa em 17 meses");
 // Lembrete: a resposta aparece na hora.
 await reserva.getByRole("button", { name: "Não", exact: true }).click();
 await expect(reserva).toContainText("Tudo bem: sem lembrete.");
 await reserva.getByRole("button", { name: "Sim", exact: true }).click();
 await expect(reserva.getByRole("button", { name: "Sim", exact: true })).toHaveAttribute("aria-pressed", "true");
 await expect(reserva).toContainText("Combinado: o aviso aparece ao abrir o app");
 await conferir(page, info, metas, "mentor-2-reserva");
 const antes = [];
 page.on("request", (r) => { if (/\/transactions$/.test(new URL(r.url()).pathname) && r.method() === "POST") antes.push(1); });
 await reserva.getByRole("button", { name: "Criar reserva", exact: true }).click();
 await expect(reserva.getByRole("group", { name: "Confirmar com o mentor" })).toContainText("Lembrete todo mês");
 expect(antes, "nada gravado antes do Confirmar").toEqual([]);
 await v.falha("Mentor · Criar reserva", reserva.getByRole("button", { name: "Confirmar" }), { url: /\/transactions$/ });
 await v.aciona("Mentor · Criar reserva", reserva.getByRole("button", { name: "Confirmar" }), { url: /\/transactions$/ });
 const cartao = page.locator(".goal-card", { hasText: "Reserva de emergência" });
 await expect(cartao).toContainText(nbsp("Plano: R$ 1.000,00 por mês"));
 await expect(cartao.locator(".meta-grafico")).toContainText("No ritmo do plano, completa em");
 await expect(cartao).toContainText("Lembrete todo mês, a partir do dia");
 await expect(page.locator(".mentor-feito")).toContainText("Reserva de emergência: criada.");
 await expect(page.locator(".mentor-feito"), "a confirmação fica à vista").toBeInViewport();
 await expect(reserva).toHaveCount(0);
 await conferir(page, info, metas, "mentor-2-reserva-criada");
 // Meta: a data calcula o valor por mês e o valor por mês calcula a data.
 await page.getByRole("button", { name: "Criar meta", exact: true }).click();
 const meta = bloco(page, "CRIAR META");
 await expect(meta.getByRole("button", { name: "Criar meta", exact: true })).toBeDisabled();
 await meta.getByLabel("Nome da meta").fill("Casa na praia");
 await dinheiro(meta.getByLabel("Valor da meta"), 3900);
 await expect(meta.getByLabel("Quanto pode guardar por mês")).toHaveValue(/300,00/);
 await expect(meta).toContainText("completa em 12 meses");
 await meta.getByLabel("Até quando").selectOption(mesMais(6));
 await expect(meta).toContainText("completa em 6 meses");
 await dinheiro(meta.getByLabel("Quanto pode guardar por mês"), 330);
 await expect(meta).toContainText("completa em 11 meses");
 await expect(meta.getByLabel("Até quando")).toHaveValue(mesMais(11));
 await conferir(page, info, metas, "mentor-1-criar-meta");
 await meta.getByRole("button", { name: "Criar meta", exact: true }).click();
 await v.aciona("Mentor · Criar meta", meta.getByRole("button", { name: "Confirmar" }), { url: /\/transactions$/ });
 const casa = page.locator(".goal-card", { hasText: "Casa na praia" });
 await expect(casa).toContainText(nbsp("Plano: R$ 330,00 por mês"));
 await expect(casa, "sem resposta, sem lembrete").not.toContainText("Lembrete todo mês");
 // A mesma sobra não é prometida de novo: com ela toda na reserva, a compra não cabe mais.
 await analisar("Televisão", 2400, 12);
 await expect(bloco(page, "AGORA NÃO")).toBeVisible();
 // Comprar mesmo assim: nunca bloqueia, abre o lançamento preenchido.
 await resultado.getByRole("button", { name: "Comprar mesmo assim" }).click();
 await expect(page.locator(".transaction-form-panel").getByLabel("Descrição")).toHaveValue("Televisão");
 await expect(page.locator(".transaction-form-panel [data-money-input]").first()).toHaveValue(/200,00/);
});

test("mentor: Guardar pra comprar vira meta sem digitar de novo; dívidas só no vermelho", async ({ page, context }, info) => {
 test.setTimeout(120000);
 const eu = await actor(info.project.name, "mentorverm"), v = varredura(page, info);
 await useActor(context, eu);
 await semear(page, eu);
 await planejar(page, info);
 await expect(bloco(page, "RESUMO DO MÊS")).toBeVisible();
 await expect(page.locator("#plano-dividas")).toHaveCount(0);
 const painel = page.locator("section.purchase-check");
 await painel.getByLabel("O que você quer comprar").fill("Geladeira");
 await dinheiro(painel.getByLabel("Valor do item"), 9000);
 await painel.getByLabel("Em quantas parcelas").fill("3");
 await painel.getByRole("button", { name: "Analisar compra" }).click();
 await painel.getByRole("button", { name: "Guardar pra comprar" }).click();
 const form = page.locator(".goal-form");
 await expect(form.getByLabel("Nome da meta")).toHaveValue("Geladeira");
 await v.aciona("Mentor · Guardar pra comprar", form.getByRole("button", { name: "Separar dinheiro" }), { url: /\/transactions$/ });
 const cartao = page.locator(".goal-card", { hasText: "Geladeira" });
 await expect(cartao).toContainText(nbsp("Meta: R$ 9.000,00"));
 await expect(cartao).toContainText(nbsp("Plano: R$ 930,00 por mês"));
 // Duas dívidas cadastradas: agora está no vermelho.
 for (const [name, saldo, parcela, juros] of [["Empréstimo", 3000, 200, 2], ["Cartão antigo", 4000, 300, 12]]) {
  const { revision } = (await call(page.request, rota(eu, "debt-plan"))).body;
  const r = await call(page.request, rota(eu, "debts"), { revision, name, originalBalance: saldo, currentBalance: saldo, minimumPayment: parcela, interestRateMonthly: juros, dueDate: `${mesMais(1)}-10`, shared: false });
  expect(r.status, JSON.stringify(r.body)).toBeLessThan(300);
 }
 await page.reload();
 await abrirPlanejamento(page, info);
 const dividas = bloco(page, "SAIR DO VERMELHO");
 await expect(dividas).toContainText(nbsp("Total em dívidasR$ 7.000,00"));
 await expect(dividas.locator(".mentor-fila li")).toHaveText([/Cartão antigo.*12% ao mês/, /Empréstimo.*2% ao mês/]);
 await cartao.getByRole("button", { name: "Ajustar plano" }).click();
 await expect(bloco(page, "PLANO DA META")).toContainText("Primeiro as dívidas");
 await bloco(page, "PLANO DA META").getByRole("button", { name: "Cancelar" }).click();
 await expect(bloco(page, "RESUMO DO MÊS")).toContainText("nas dívidas");
 await conferir(page, info, page.locator("#plano-dividas"), "mentor-6-dividas");
 // Valor e prazo editáveis: o prazo pedido recalcula o valor.
 await dividas.getByLabel("Quitar em (meses)").fill("12");
 await expect(dividas).toContainText("você quita tudo em 12 meses");
 await dividas.getByRole("button", { name: "Aceitar plano" }).click();
 await v.aciona("Mentor · Aceitar plano das dívidas", dividas.getByRole("button", { name: "Confirmar" }), { url: /debt-plan$/, metodo: "PUT" });
 await expect(dividas).toContainText("Plano aceito:");
 expect((await call(page.request, rota(eu, "debt-plan"))).body.userPayment).toBeGreaterThan(0);
 await dividas.getByRole("button", { name: "+ Adicionar dívida que falta" }).click();
 await expect(page.locator(".dp-dialog")).toBeVisible();
});

test("mentor: lembrete mensal no Início leva a guardar, e a evolução ganha o mês novo", async ({ page, context }, info) => {
 const eu = await actor(info.project.name, "mentorvazio"), curto = (n) => mesMais(n).split("-").reverse().map((x) => x.slice(-2)).join("/");
 await useActor(context, eu);
 await lancar(page, eu, { type: "receita", category: "Salário", description: "Salário", amount: 3000 });
 await lancar(page, eu, { type: "meta", category: "Planejamento", description: "Reserva de emergência", amount: 600, goalTarget: 6000, date: `${mesMais(-3)}-01`, notes: `Plano do mentor: guardar R$ 200,00 por mês até ${mesMais(27).split("-").reverse().join("/")}. Lembrete mensal: dia 01. Guardado: ${curto(-3)} R$ 200,00; ${curto(-2)} R$ 400,00; ${curto(-1)} R$ 600,00.` });
 await page.goto("/");
 const aviso = page.getByRole("complementary", { name: "Lembretes de vencimento" });
 await expect(aviso).toContainText("Hora de guardar");
 await expect(aviso).toContainText(nbsp("R$ 200,00"));
 await expect(page.locator(".hero").first()).toBeVisible();
 await page.waitForTimeout(process.env.PRINTS_DIR ? 2500 : 0);
 await tela(page, info, "mentor-9-lembrete-no-inicio");
 await aviso.getByRole("button", { name: "Guardar agora" }).click();
 const form = page.locator(".goal-form");
 await expect(form.getByLabel("Total guardado")).toHaveValue(/800,00/);
 await form.getByRole("button", { name: "Salvar alteração" }).click();
 const cartao = page.locator(".goal-card", { hasText: "Reserva de emergência" });
 await expect(form).toHaveCount(0);
 await expect(cartao.locator(".meta-tela i:not(.chegada)"), "três meses anotados e o de agora").toHaveCount(4);
 await cartao.getByText("Ver mês a mês").click();
 await expect(cartao.locator(".meta-grafico li")).toHaveCount(4);
 await conferir(page, info, page.locator("#metas-reservas"), "mentor-2-reserva-evolucao");
 await page.reload();
 await expect(page.locator(".hero").first()).toBeVisible();
 await expect(page.getByRole("button", { name: "Guardar agora" }), "guardou no mês, o aviso some").toHaveCount(0);
 // Deixa a conta como estava para o próximo teste.
 for (const item of (await call(page.request, rota(eu, "transactions"))).body.transactions) await call(page.request, rota(eu, `transactions/${item._id}`), {}, "DELETE");
});

test("mentor: sem dados não inventa; saldo negativo abre a parte de dívidas", async ({ page, context }, info) => {
 const eu = await actor(info.project.name, "mentorvazio");
 await useActor(context, eu);
 await lancar(page, eu, { type: "meta", category: "Planejamento", description: "Curso", amount: 10, goalTarget: 900 });
 await planejar(page, info);
 await expect(page.locator(".mentor-inicio button")).toHaveCount(2);
 await page.getByRole("button", { name: "Criar reserva de emergência" }).click();
 await expect(bloco(page, "RESERVA DE EMERGÊNCIA")).toContainText("Lance suas receitas e despesas do mês para o mentor calcular.");
 for (const campo of await bloco(page, "RESERVA DE EMERGÊNCIA").locator("[data-money-input]").all()) await expect(campo, "sem dado, sem número sugerido").toHaveValue("");
 await expect(bloco(page, "RESUMO DO MÊS")).toContainText("Lance suas receitas e despesas do mês");
 await expect(page.locator("#plano-dividas")).toHaveCount(0);
 await conferir(page, info, page.locator("#metas-reservas"), "mentor-7-sem-dados");
 await lancar(page, eu, { description: "Conserto", category: "Moradia", amount: 3000 });
 await page.reload();
 await abrirPlanejamento(page, info);
 await expect(bloco(page, "SAIR DO VERMELHO")).toContainText(/Seu saldo está em R\$\s-2\.0\d0,00/);
 await expect(bloco(page, "SAIR DO VERMELHO")).toContainText("Faltam as receitas deste mês.");
});

test("mentor: no Gratuito a educação é aberta e o plano do mentor fica no convite", async ({ page, context }, info) => {
 const eu = await actor(info.project.name, "gratis");
 await useActor(context, eu);
 await planejar(page, info);
 await expect(page.locator(".mentor-aulas")).toBeVisible();
 await expect(page.getByText(/R\$\s9,90/).first()).toBeVisible();
 await expect(page.getByRole("region", { name: /^Mentor: / }), "nenhum veredito nem plano").toHaveCount(0);
 await expect(page.locator(".mentor-aulas")).not.toContainText(/dívidas do mais|R\$/);
 await expect(page.getByRole("button", { name: "Aceitar plano" })).toHaveCount(0);
 const r = await call(page.request, rota(eu, "category-limits"), { category: "Lazer", limit: 100 }, "PUT");
 expect([r.status, r.body.code]).toEqual([403, "PLAN_REQUIRED"]);
 await expect(page.locator("#abertura")).toHaveCount(0);
 if (process.env.PRINTS_DIR) await page.screenshot({ path: `${process.env.PRINTS_DIR}/${info.project.name === "mobile" ? "celular" : "pc"}-mentor-8-gratuito.png`, fullPage: true });
});

test("tour: 6 telas por Configurações, voltar, avançar, começar, pular, nada cortado e nada gravado ao rever", async ({ page, context }, info) => {
 const eu = await actor(info.project.name, "mentor");
 await useActor(context, eu);
 await page.addLocatorHandler(page.getByRole("button", { name: "Fechar lembrete", exact: true }), async (x) => { await x.click(); });
 await page.goto("/");
 await expect(page.locator(".hero").first()).toBeVisible();
 const tour = page.getByRole("dialog", { name: "Tour do FinanFlow" });
 await expect(tour, "quem já viu o tour antigo não é obrigado a ver de novo").toHaveCount(0);
 const abrir = async () => {
  await page.getByRole("button", { name: "Abrir menu do perfil", exact: true }).click();
  await page.getByRole("menuitem", { name: "Configurações", exact: true }).click();
  await page.getByRole("button", { name: /^Ver o tour/ }).click();
  await expect(tour).toBeVisible();
 };
 // Rever é só olhar: nenhum pedido de escrita, nem card de primeira conta no fim.
 const escritas = [];
 page.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/") && r.method() !== "GET") escritas.push(`${r.method()} ${r.url()}`); });
 const NOMES = ["1-bem-vindo", "2-contas-e-cartao", "3-lance-falando", "4-transfira", "5-mentor", "6-manual-e-rever"];
 await abrir();
 const passo = (n) => expect(tour.getByRole("progressbar")).toHaveAttribute("aria-valuenow", String(n));
 const tamanhos = info.project.name === "mobile" ? [[400, 860], [360, 640]] : [[1280, 800], [1024, 768]];
 for (let n = 1; n <= 6; n++) {
  await passo(n);
  await expect(tour.getByRole("button", { name: "Pular" })).toBeVisible();
  for (const [width, height] of [...tamanhos].reverse()) {
   await page.setViewportSize({ width, height });
   await page.waitForTimeout(350);
   const lado = await tour.evaluate((e) => [...e.querySelectorAll("*")].filter((x) => x.clientWidth && getComputedStyle(x).display !== "inline" && !x.closest("svg") && x.scrollWidth > x.clientWidth + 1).map((x) => `${x.className}: ${x.textContent.slice(0, 30)}`));
   expect(lado, `tela ${n} em ${width}px: texto cortado`).toEqual([]);
   if (height > 700) { const b = await tour.locator(".tour-main").boundingBox(); expect(b.y + b.height, `tela ${n} em ${width}x${height}: botão à vista sem rolar`).toBeLessThanOrEqual(height); }
  }
  // Verde vivo aprovado na confirmação: letra grande em negrito, mínimo de 3:1. "Flow" é a marca.
  expect((await ilegiveis(tour)).filter((x) => x.texto !== "Flow" && !(x.classe === "tour-fake-confirmar" && x.razao >= 3)), `tela ${n}: letra difícil de ler`).toEqual([]);
  if (process.env.PRINTS_DIR) { fs.mkdirSync(process.env.PRINTS_DIR, { recursive: true }); await page.screenshot({ path: `${process.env.PRINTS_DIR}/${info.project.name === "mobile" ? "celular" : "pc"}-${NOMES[n - 1]}.png` }); }
  if (n === 3) { await tour.getByRole("button", { name: "Voltar" }).click(); await passo(2); await tour.getByRole("button", { name: "Próximo" }).click(); await passo(3); }
  if (n < 6) await tour.getByRole("button", { name: "Próximo" }).click();
 }
 await tour.getByRole("button", { name: "Começar" }).click();
 await expect(tour).toHaveCount(0);
 await expect(page.locator(".first-account-overlay")).toHaveCount(0);
 await expect(page.getByRole("heading", { name: "Configurações", exact: true })).toBeVisible();
 await abrir();
 await passo(1);
 await tour.getByRole("button", { name: "Pular" }).click();
 await expect(tour).toHaveCount(0);
 expect(escritas).toEqual([]);
});

test("Como usar o app no alto das Configurações; manual do tour; topo do Planejamento sem texto por trás", async ({ page, context }, info) => {
 const cel = info.project.name === "mobile", eu = await actor(info.project.name, "mentor");
 const print = async (nome) => { if (!process.env.PRINTS_DIR) return; await page.waitForTimeout(600); fs.mkdirSync(process.env.PRINTS_DIR, { recursive: true }); await page.screenshot({ path: `${process.env.PRINTS_DIR}/${cel ? "celular" : "pc"}-${nome}.png` }); };
 await page.setViewportSize(cel ? { width: 400, height: 860 } : { width: 1280, height: 800 });
 await useActor(context, eu);
 await planejar(page, info);
 if (cel) {
  // O topo encolhe ao rolar. O que passa por trás dele não pode aparecer: ele precisa ter fundo no Planejamento.
  await print("9-planejamento-topo-parado");
  // Ao abrir, a tela ainda volta ao topo: rola de novo até o topo encolher.
  await expect(async () => { await page.evaluate(() => window.scrollTo(0, 100)); await page.waitForTimeout(200); expect(await page.locator("html.ff-topo-mini").count()).toBe(1); }).toPass({ timeout: 15000 });
  await expect.poll(() => page.locator(".sidebar").evaluate((e) => getComputedStyle(e).backgroundImage)).toContain("linear-gradient");
  await print("10-planejamento-topo-rolado");
  await page.evaluate(() => document.querySelector("#planejar-compra").scrollIntoView({ block: "start" }));
  const topo = await page.locator(".sidebar").boundingBox(), alvo = await page.locator("#planejar-compra").boundingBox();
  expect(alvo.y, "atalho para abaixo do topo").toBeGreaterThanOrEqual(topo.y + topo.height);
  await page.evaluate(() => window.scrollTo(0, 0));
 } else await print("9-planejamento-topo");
 await page.getByRole("button", { name: "Abrir menu do perfil", exact: true }).click();
 await page.getByRole("menuitem", { name: "Configurações", exact: true }).click();
 const grupo = page.locator(".aj-group").first();
 await expect(grupo.getByRole("heading")).toHaveText("Como usar o app");
 for (const nome of [/^Ver o tour/, /^Manual do FinanFlow/]) await expect(page.getByRole("button", { name: nome })).toHaveCount(1);
 await print("7-configuracoes-como-usar");
 await grupo.getByRole("button", { name: /^Manual do FinanFlow/ }).click();
 await page.getByRole("button", { name: "O tour de boas-vindas" }).click();
 await expect(page.getByText("Configurações → Como usar o app → Ver o tour", { exact: false })).toBeVisible();
 await expect(page.getByText(/coruja/i)).toHaveCount(0);
 expect(await page.locator(".mn-nav").evaluate((e) => [...e.children].filter((x) => { const r = x.getBoundingClientRect(), p = e.getBoundingClientRect(); return r.right > p.right || r.left < p.left; }).length), "barra do manual cabe inteira").toBe(0);
 await print("8-manual-pagina-do-tour");
});
