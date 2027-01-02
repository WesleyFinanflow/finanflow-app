import { test, expect } from "@playwright/test";
import { actor, useActor, call, transaction, month, hoje } from "../financial-fixtures.js";
// Computador no modelo "azul esticado" (aprovado em 02/01/2027) e celular exatamente como era.
const pc = (info) => info.project.name === "desktop";
const somaDias = (n) => { const d = new Date(`${hoje()}T12:00:00`); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const caixa = (alvo) => alvo.evaluate((e) => { const r = e.getBoundingClientRect(), c = getComputedStyle(e); return { x: r.x, y: r.y, w: r.width, h: r.height, direita: r.right, fundo: c.backgroundColor }; });
const semRolagem = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const reais = (texto) => Number(texto.replace(/[^\d,-]/g, "").replace(",", "."));

const DESTINOS = ["Início", "Lançamentos", "Contas", "Planejamento", "Transferir", "Relatórios", "Assistente", "Espaço do casal", "Importar extrato", "Conectar assistente", "Configurações"];

// Um usuário só, com duas contas, uma receita paga e uma conta que vence daqui a dois dias.
async function preparar(page, context, info) {
  const eu = await actor(info.project.name, "azul"); await useActor(context, eu);
  const contas = `/api/spaces/${eu.spaceId}/accounts`, rota = `/api/spaces/${eu.spaceId}/transactions`;
  if ((await call(page.request, contas)).body.accounts.length < 2) {
    expect((await call(page.request, contas, { name: "Nubank", balance: 250.5, kind: "corrente", bankCode: "260" })).status).toBe(201);
    expect((await call(page.request, rota, transaction({ type: "receita", description: "Salário azul", amount: 2000, category: "Salário", status: "pago", date: `${month()}-01` }))).status).toBe(201);
    expect((await call(page.request, rota, transaction({ description: "Luz azul", amount: 300, date: somaDias(2) }))).status).toBe(201);
  }
  await page.goto("/"); await expect(page.locator(".saldo-card").first()).toBeVisible();
  return eu;
}

test("PC: barra branca de 248px sem o botão dourado duplicado, Nova transação abre o formulário e todos os destinos continuam lá", async ({ page, context }, info) => {
  test.skip(!pc(info), "só no computador");
  await preparar(page, context, info);
  const barra = await caixa(page.locator(".sidebar"));
  expect(barra.w).toBe(248); expect(barra.fundo).toBe("rgb(255, 255, 255)");
  const menu = page.getByRole("navigation", { name: "Menu" });
  for (const nome of DESTINOS) await expect(menu.getByRole("button", { name: nome, exact: true })).toHaveCount(1);
  await expect(page.getByRole("button", { name: /Pesquisar/ })).toBeVisible(); await expect(page.locator(".sino")).toBeVisible();
  // Sem o botão dourado duplicado na barra: o menu encosta na marca (sem buraco) e quem abre é o "Nova transação".
  await expect(page.locator(".desk-novo")).toHaveCount(0);
  await expect(page.locator(".sidebar").getByRole("button", { name: "Novo lançamento", exact: true })).toHaveCount(0);
  const [marca, menuCaixa] = [await caixa(page.locator(".sidebar .brand")), await caixa(menu)];
  expect(menuCaixa.y - (marca.y + marca.h), "menu logo abaixo da marca").toBeLessThanOrEqual(1);
  await page.getByRole("button", { name: "Nova transação", exact: true }).click();
  await expect(page.getByText("Lançamento manual")).toBeVisible(); await expect(page.locator(".leque")).toHaveCount(0);
});

test("PC: a barra é uma lista só, sem títulos, com Início primeiro e tudo à vista sem rolar", async ({ page, context }, info) => {
  test.skip(!pc(info), "só no computador");
  await preparar(page, context, info);
  const menu = page.getByRole("navigation", { name: "Menu" }), inicio = menu.getByRole("button").first();
  expect(await menu.getByRole("button").evaluateAll((todos) => todos.map((b) => b.textContent.trim()))).toEqual(DESTINOS);
  for (const titulo of ["Mais", "Sistema"]) await expect(menu.getByText(titulo, { exact: true })).toHaveCount(0);
  await expect(menu.getByRole("group")).toHaveCount(0);
  await expect(inicio).toHaveAttribute("aria-current", "page"); await expect(inicio).toHaveCSS("background-color", "rgb(15, 27, 77)");
  for (const [width, height] of [[1280, 720], [1366, 768], [1366, 640], [1366, 600], [1440, 900]]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => menu.evaluate((e) => e.scrollHeight - e.clientHeight), `barra em ${width}x${height}`).toBeLessThanOrEqual(0);
    for (const alvo of [inicio, menu.getByRole("button", { name: "Configurações", exact: true }), page.locator(".sidebar .profile-menu-trigger")]) await expect(alvo, `${width}x${height}`).toBeInViewport({ ratio: 1 });
    // O último item termina antes do perfil: nada fica por baixo dele.
    const [ultimo, perfil] = [await caixa(menu.getByRole("button").last()), await caixa(page.locator(".sidebar-user-zone"))];
    expect(ultimo.y + ultimo.h).toBeLessThanOrEqual(perfil.y); expect(ultimo.h).toBeGreaterThanOrEqual(32);
  }
});

test("PC: Pesquisar sem o selo do atalho, e a busca abre pelo clique e pelo Ctrl+K", async ({ page, context }, info) => {
  test.skip(!pc(info), "só no computador");
  await preparar(page, context, info);
  const botao = page.getByRole("button", { name: "Pesquisar", exact: true }), busca = page.getByRole("dialog", { name: "Pesquisar" });
  await expect(botao).toHaveText("Pesquisar"); await expect(botao.locator("kbd")).toHaveCount(0); await expect(botao).not.toHaveAttribute("title", /.*/);
  await expect(page.getByText(/Ctrl ?\+? ?K/i)).toHaveCount(0);
  await botao.click(); await expect(busca).toBeVisible();
  await page.keyboard.press("Control+k"); await expect(busca).toHaveCount(0);
  await page.keyboard.press("Control+k"); await expect(busca).toBeVisible();
  await page.keyboard.press("Control+k"); await expect(busca).toHaveCount(0);
});

test("PC: cartão azul esticado traz saldo, previsto, Principal/Total, receitas, despesas e contas a vencer", async ({ page, context }, info) => {
  test.skip(!pc(info), "só no computador");
  await preparar(page, context, info);
  const azul = page.locator(".saldo-card.azul"), saldo = azul.locator(".saldo-value"), previsto = azul.locator(".azul-previsto b");
  const largura = await caixa(azul), fila = await caixa(page.locator(".home-side"));
  expect(Math.abs(largura.direita - fila.direita), "vai até o fim da coluna da direita").toBeLessThanOrEqual(1); expect(largura.w).toBeGreaterThan(900);
  await expect(azul.getByText("Previsto até o fim do mês")).toBeVisible();
  await expect(azul.locator(".saldo-item.income")).toContainText("2.000,00"); await expect(azul.locator(".saldo-item.income")).toContainText("Entradas do mês"); await expect(azul.locator(".saldo-item.expense")).toContainText("Saídas do mês");
  await expect(azul.locator(".azul-vencer")).toContainText("1 esta semana");
  const principal = azul.getByRole("button", { name: "Principal", exact: true }), total = azul.getByRole("button", { name: "Total", exact: true });
  await expect(principal).toBeVisible(); await expect(total).toBeVisible();
  const antes = { saldo: reais(await saldo.textContent()), previsto: reais(await previsto.textContent()) };
  // A conta a vencer só entra no previsto se cair neste mês.
  const pendente = somaDias(2).slice(0, 7) === month() ? 300 : 0;
  expect(antes.previsto).toBeCloseTo(antes.saldo - pendente, 2);
  await total.click();
  await expect(azul.locator(".saldo-label span")).toHaveText("Saldo total");
  expect(reais(await saldo.textContent())).toBeCloseTo(antes.saldo + 250.5, 2); expect(reais(await previsto.textContent())).toBeCloseTo(antes.previsto + 250.5, 2);
  await azul.locator(".saldo-eye").click();
  await expect(saldo).toHaveText("••••"); await expect(previsto).toHaveText("••••"); await expect(azul).not.toContainText("2.000,00");
  await azul.locator(".saldo-eye").click(); await principal.click();
  await azul.getByRole("button", { name: "Ver vencimentos" }).click();
  await expect(page.getByText("Luz azul").first()).toBeVisible();
});

test("PC: nada rola de lado em 1024, 1280 e 1440, e as contas ficam três por linha", async ({ page, context }, info) => {
  test.skip(!pc(info), "só no computador");
  await preparar(page, context, info);
  for (const largura of [1024, 1280, 1440]) {
    await page.setViewportSize({ width: largura, height: 900 });
    for (const tela of ["Início", "Lançamentos", "Contas", "Planejamento", "Relatórios"]) {
      await page.locator(".sidebar-nav").getByRole("button", { name: tela, exact: true }).click(); await page.waitForTimeout(350);
      expect(await semRolagem(page), `${tela} em ${largura}`).toBeLessThanOrEqual(0);
    }
  }
  await page.locator(".sidebar-nav").getByRole("button", { name: "Contas", exact: true }).click();
  const [a, b, nova] = [await caixa(page.locator(".multi-grade li").nth(0)), await caixa(page.locator(".multi-grade li").nth(1)), await caixa(page.locator(".multi-nova"))];
  expect(Math.abs(a.y - b.y)).toBeLessThanOrEqual(1); expect(Math.abs(a.y - nova.y)).toBeLessThanOrEqual(1); expect(nova.x).toBeGreaterThan(b.x);
  await expect(page.locator(".multi-resumo")).toContainText("Livre"); await expect(page.getByRole("button", { name: "Transferir agora" })).toBeVisible();
  await page.locator(".multi-nova").click(); await expect(page.getByRole("dialog", { name: "Nova conta" })).toBeVisible();
});

test("Celular: continua como era, sem barra branca nem nada do computador", async ({ page, context }, info) => {
  test.skip(pc(info), "só no celular");
  await preparar(page, context, info);
  await expect(page.locator(".bottom-bar")).toBeVisible();
  for (const so of [".desk-novo", ".desk-topo", ".saldo-card.azul", ".azul-vencer", ".home-side"]) await expect(page.locator(so), so).toHaveCount(0);
  await expect(page.locator(".sidebar")).not.toHaveCSS("background-color", "rgb(255, 255, 255)");
  // Cartão de saldo de sempre: um botão só, com o destino, e receitas/despesas embaixo dele.
  const cartao = page.locator(".balance-focus"), botao = cartao.locator(".balance-view-toggle");
  await expect(botao).toHaveCount(1); await expect(botao).toHaveText("Total"); await expect(cartao.locator(".saldo-item")).toHaveCount(2);
  const [b, divisao] = [await caixa(botao), await caixa(cartao.locator(".saldo-split"))]; expect(b.y + b.h).toBeLessThanOrEqual(divisao.y);
  expect(await semRolagem(page)).toBeLessThanOrEqual(0);
  await page.getByRole("button", { name: "Contas", exact: true }).last().click();
  await expect(page.locator(".multi-account-list li").first()).toBeVisible();
  for (const so of [".multi-grade", ".multi-nova", ".multi-resumo", ".multi-faixa", ".multi-previsto"]) await expect(page.locator(so), so).toHaveCount(0);
  const [um, dois] = [await caixa(page.locator(".multi-account-list li").nth(0)), await caixa(page.locator(".multi-account-list li").nth(1))]; expect(dois.y).toBeGreaterThanOrEqual(um.y + um.h); expect(dois.x).toBe(um.x);
});
