const { chromium } = require("playwright");
const B = "http://localhost:3000";
const t0 = Date.now();
let fails = 0;
const ok = (c, m) => {
  if (!c) fails++;
  console.log(c ? "ok  " : "FALHA", ((Date.now() - t0) / 1000).toFixed(1), m);
};
const watch = (p, n) => {
  p.on("pageerror", (e) => console.log(n, "ERR", e.message.slice(0, 300)));
  p.on("console", (m) => m.type() === "error" && console.log(n, "console:", m.text().slice(0, 300)));
};
const row = (p, t) => p.getByRole("button", { name: new RegExp(t) });
const add = async (p, t) => {
  await p.fill("#lancar", t);
  await p.press("#lancar", "Enter");
};
(async () => {
  const br = await chromium.launch();
  const mk = async (n) => {
    const c = await br.newContext({ viewport: { width: 1280, height: 900 }, locale: "pt-BR" });
    const p = await c.newPage();
    p.setDefaultTimeout(6000);
    watch(p, n);
    return [c, p];
  };
  const [ca, a] = await mk("A");
  const mail = `a${Date.now()}@teste.local`;
  for (const tela of ["/criar-conta", "/entrar", "/nova-senha"]) {
    await a.goto(B + tela);
    await a.getByRole("link", { name: "Voltar ao início" }).click();
    await a.locator("#experimente").waitFor();
  }
  ok(true, "as telas de entrada têm volta para o início");
  const [cl, lento] = await mk("lento");
  await (await cl.newCDPSession(lento)).send("Emulation.setCPUThrottlingRate", { rate: 6 });
  await lento.goto(B, { waitUntil: "commit" });
  await lento.locator("#experimente").click();
  await lento.keyboard.type("padaria 12", { delay: 60 });
  await lento.waitForTimeout(1500);
  ok((await lento.inputValue("#experimente")) === "padaria 12", "escrever antes de a página carregar não perde nada");
  await cl.close();
  const [cs, sem] = await mk("sem valor");
  await sem.goto(B);
  await sem.fill("#experimente", "padaria");
  await sem.getByRole("button", { name: "Começar a usar" }).first().click();
  await sem.waitForURL("**/painel");
  ok((await sem.inputValue("#lancar")) === "padaria", "o que foi escrito sem valor vai junto para o painel");
  await cs.close();
  await a.fill("#experimente", "padaria 12,50 ontem #cafés");
  const exemplo = a.getByRole("region", { name: "Um mês de exemplo com o seu gasto" });
  await exemplo.getByText("Padaria").waitFor();
  ok(true, "o gasto escrito entra no mês de exemplo");
  await a.getByRole("button", { name: "Começar a usar" }).first().click();
  await a.waitForURL("**/painel");
  await row(a, "Padaria").first().waitFor();
  ok(true, "visitante começa com a frase que escreveu");
  ok((await a.locator("body").innerText()).includes("Cafés"), "rótulo novo criado");
  await add(a, "mercado 84,90 #mercado");
  await row(a, "Mercado.*84,90").waitFor();
  await a.getByRole("button", { name: "Desfazer" }).first().click();
  await a.waitForTimeout(500);
  ok(!(await row(a, "Mercado.*84,90").count()), "desfazer lançamento");
  await add(a, "mercado 84,90 #mercado");
  await add(a, "cinema");
  await a.getByText("Falta o valor. Escreva").waitFor();
  ok(true, "avisa que falta o valor");
  await add(a, "cinema 0");
  await a.getByText("precisa ser maior que zero").waitFor();
  await add(a, "cinema 99999999999");
  await a.getByText("alto demais. O maior").waitFor();
  ok(true, "um valor que não serve diz por quê");
  await a.fill("#lancar", "");
  await a.focus("#lancar");
  await a.keyboard.type("feira 38,50 ");
  await a.keyboard.type("ontem ");
  await a.waitForFunction(() => document.querySelector("#lancar").value === "feira R$ 38,50 ontem ");
  ok(true, "o valor vira dinheiro enquanto a pessoa escreve");
  ok((await a.locator("form .trecho").allInnerTexts()).join("|") === "R$ 38,50|ontem", "valor e dia ficam destacados");
  await a.keyboard.press("ControlOrMeta+z");
  ok((await a.inputValue("#lancar")).startsWith("feira"), "desfazer do navegador continua valendo");
  await a.fill("#lancar", "");
  await a.keyboard.press("Tab");
  await a.getByRole("button", { name: "Novo lançamento" }).click();
  await a.getByLabel("Valor", { exact: true }).pressSequentially("1200");
  await a.getByRole("button", { name: "Entrada" }).click();
  await a.getByLabel("O que foi").fill("Freela");
  // Quadro a quadro, o fundo só clareia e a caixa não muda de altura: uma captura parada não mostra se ela pisca.
  await a.waitForTimeout(400);
  await a.evaluate(() => {
    window.quadros = [];
    const sample = () => {
      const [back, box] = ["overlay", "content"].map((slot) => document.querySelector(`[data-slot=dialog-${slot}]`));
      if (!back) return;
      window.quadros.push([Number(getComputedStyle(back).opacity), box.offsetHeight]);
      requestAnimationFrame(sample);
    };
    sample();
  });
  await a.getByRole("dialog").getByRole("button", { name: "Lançar", exact: true }).click();
  await row(a, "Freela.*1.200,00").waitFor();
  await a.locator("[data-slot=dialog-overlay]").waitFor({ state: "detached" });
  const frames = await a.evaluate(() => window.quadros);
  ok(
    frames.some(([opacity]) => opacity > 0.05 && opacity < 0.95) &&
      frames.every(([opacity, height], i) => i === 0 || (opacity <= frames[i - 1][0] && height === frames[0][1])),
    "o diálogo fecha sem piscar nem pular"
  );
  ok(true, "lança uma entrada pelo formulário");
  await add(a, "teatro 40");
  await row(a, "Teatro.*Lazer").waitFor();
  ok(true, "o rótulo que o título pede nasce com o lançamento");
  await add(a, "show 80 #la");
  await a.waitForFunction(() => document.querySelector("#lancar").value.endsWith("#Lazer "));
  await a.press("#lancar", "Enter");
  await row(a, "Show.*Lazer.*80,00").waitFor();
  ok(!(await row(a, "Show").innerText()).includes("La\n"), "Enter completa o rótulo pela metade antes de lançar");
  await add(a, "café 7 e pão 5");
  await row(a, "Café.*7,00").waitFor();
  await row(a, "Pão.*5,00").waitFor();
  ok(true, "dois valores na frase viram dois lançamentos");
  const seguidos = ["pilha", "cola", "fita", "clipe", "caneta", "régua"];
  for (const [i, nome] of seguidos.entries()) await add(a, `${nome} ${i + 1},50 ontem`);
  await row(a, "Régua").waitFor();
  const anotados = await a.locator("main").innerText();
  ok(
    seguidos.every((nome) => anotados.toLowerCase().includes(nome)),
    "lançar em sequência, sem pausa, não perde nenhum"
  );
  await a.goto(B + "/orcamentos");
  await a.getByRole("button", { name: "Criar um orçamento" }).click();
  await a.getByLabel("Nome", { exact: true }).fill("Mercado do mês");
  await a.getByLabel("Limite").fill("abc");
  await a.getByRole("button", { name: "Criar orçamento" }).click();
  ok(await a.getByText("Escreva um valor").isVisible(), "valida o limite");
  await a.getByLabel("Limite").fill("1.500");
  await a.getByRole("button", { name: "Criar orçamento" }).click();
  await a.getByText("de R$ 1.500").waitFor();
  ok(true, "orçamento criado");
  await a.goto(B + "/painel?mes=2026-01");
  await a.getByText("Nada lançado em janeiro").waitFor();
  const vazio = await a.locator("main").innerText();
  ok(!/R\$ 0|do limite|Ritmo/.test(vazio), "um mês sem lançamentos não mostra zeros nem o orçamento de hoje");
  await a.getByRole("link", { name: /^Voltar para/ }).click();
  await row(a, "Régua").waitFor();
  await a.goto(B + "/criar-conta");
  // O aviso depende da sessão deste aparelho, que só é lida depois da hidratação.
  await a.getByText("vai junto para a conta").waitFor();
  ok(true, "avisa que os dados vão junto");
  await a.getByRole("link", { name: "Voltar ao painel" }).click();
  await a.waitForURL("**/painel");
  ok(true, "quem já usa o app volta ao painel");
  const naCapa = async (quando) => {
    await a.waitForURL(B + "/");
    await a.getByRole("heading", { name: "Saiba para onde vai o seu dinheiro" }).waitFor();
    await a.waitForTimeout(700);
    ok(new URL(a.url()).pathname === "/", `a página inicial continua aberta ${quando}`);
  };
  await a.goto(B + "/conta");
  await a.getByRole("link", { name: "Ver a página inicial" }).click();
  await naCapa("pelo botão da Conta");
  await a.getByRole("button", { name: "Abrir o painel" }).first().click();
  await a.waitForURL("**/painel");
  await a.getByRole("link", { name: "Valor Seguro, página inicial" }).click();
  await naCapa("pela logo");
  await a.goto(B + "/");
  await naCapa("pelo endereço");
  await a.goto(B + "/criar-conta");
  await a.getByLabel("Nome").fill("Ana");
  await a.getByLabel("E-mail").fill(mail);
  await a.getByLabel("Senha").fill("curta");
  await a.getByRole("button", { name: "Criar conta" }).click();
  ok(await a.getByText("pelo menos 10 caracteres").first().isVisible(), "valida a senha");
  await a.getByLabel("Senha").fill("uma frase bem longa");
  await a.getByRole("button", { name: "Criar conta" }).click();
  await a.waitForURL("**/painel");
  await a.getByText("Em dia").waitFor();
  // O painel mostra só os últimos; a lista inteira fica em Lançamentos.
  await a.goto(B + "/lancamentos");
  await row(a, "Mercado.*84,90").waitFor();
  await row(a, "Padaria").first().waitFor();
  ok(true, "dados de visitante foram para a conta");
  const dbs = await a.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
  ok(!dbs.some((d) => d.includes(":v-")), "banco do visitante apagado");
  const [cb, b] = await mk("B");
  await b.goto(B + "/entrar");
  await b.getByLabel("E-mail").fill(mail);
  await b.getByLabel("Senha").fill("senha errada!!");
  await b.getByRole("button", { name: "Entrar" }).click();
  await b.getByText("não conferem").waitFor();
  ok(true, "senha errada tem mensagem");
  await b.getByLabel("Senha").fill("uma frase bem longa");
  await b.getByRole("button", { name: "Entrar" }).click();
  await b.waitForURL("**/painel");
  await b.goto(B + "/lancamentos");
  await row(b, "Mercado.*84,90").waitFor();
  ok(true, "segundo aparelho recebe tudo");
  await a.goto(B + "/painel");
  await b.goto(B + "/painel");
  const s = Date.now();
  await add(a, "livro 45 #lazer");
  await row(b, "Livro").waitFor();
  ok(true, `aparece no outro aparelho em ${Date.now() - s} ms`);
  await row(b, "Livro").click();
  await b.getByLabel("Valor", { exact: true }).fill("55,00");
  await b.getByRole("button", { name: "Salvar" }).click();
  await row(a, "Livro.*55,00").waitFor();
  ok(true, "edição volta para o primeiro");
  await row(a, "Livro").click();
  await a.getByRole("button", { name: "Apagar" }).click();
  await row(b, "Livro").waitFor({ state: "detached" });
  await a.getByRole("button", { name: "Desfazer" }).first().click();
  await row(b, "Livro.*55,00").waitFor();
  ok(true, "apagar e desfazer sincronizam");
  await a.evaluate(() => navigator.serviceWorker.ready);
  await a.waitForTimeout(500);
  await a.addInitScript(() => {
    window.__seen = [];
    new MutationObserver(() => {
      const t = document.body?.innerText || "";
      if (t && window.__seen.at(-1) !== t) window.__seen.push(t);
      if (!window.__t && /Livro/.test(t)) window.__t = performance.now();
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  await ca.setOffline(true);
  await a.reload();
  await row(a, "Livro").waitFor();
  const r = await a.evaluate(() => ({
    t: Math.round(window.__t),
    first: (window.__seen[0] || "").slice(0, 60).replace(/\n/g, " | "),
    emptySeen: window.__seen.some((x) => /Vamos ver para onde/.test(x)),
  }));
  ok(!r.emptySeen, `recarrega sem rede com os dados em ${r.t} ms, sem tela vazia; primeiro texto: ${r.first}`);
  await add(a, "táxi 23,40 #transporte");
  await row(a, "Táxi").waitFor();
  await a.getByText("Sem internet").or(a.getByText("para enviar")).first().waitFor();
  ok(true, "lança sem rede");
  await a.waitForTimeout(400);
  await a.reload();
  await row(a, "Táxi").waitFor();
  ok(true, "continua depois de recarregar sem rede");
  await ca.setOffline(false);
  const o = Date.now();
  await row(b, "Táxi").waitFor({ timeout: 20000 });
  ok(true, `sobe quando a rede volta (${Date.now() - o} ms)`);
  await a.getByText("Em dia").waitFor({ timeout: 10000 });
  const outra = await ca.newPage();
  watch(outra, "A2");
  await outra.goto(B + "/painel");
  await row(outra, "Táxi").waitFor();
  await ca.setOffline(true);
  await add(outra, "ônibus 5 #transporte");
  await add(a, "banca 7");
  await row(a, "Ônibus").waitFor();
  await row(outra, "Banca").waitFor();
  ok(true, "duas abas se acompanham sem rede");
  await a.reload();
  await row(a, "Ônibus").waitFor();
  await outra.close();
  await ca.setOffline(false);
  await row(b, "Ônibus").waitFor({ timeout: 20000 });
  await row(b, "Banca").waitFor();
  ok(true, "o que foi escrito nas duas sobe, mesmo com uma fechada");
  await a.getByText("Em dia").waitFor({ timeout: 10000 });
  await a.goto(B + "/lancamentos?mes=foo&busca=livro");
  await row(a, "Livro").first().waitFor();
  ok(!(await row(a, "Banca").count()), "um mês inválido no endereço é ignorado e a busca vale");
  await a.getByRole("link", { name: "Lançamentos" }).first().click();
  await row(a, "Banca").first().waitFor();
  ok((await a.locator("#buscar").inputValue()) === "", "o menu limpa a busca");
  await a.goto(B + "/conta");
  await a.getByRole("button", { name: "Sair" }).click();
  await a.waitForURL(B + "/");
  const left = await a.evaluate(async () => [
    (await indexedDB.databases()).map((d) => d.name),
    Object.keys(localStorage),
  ]);
  ok(left[0].length === 0 && !left[1].includes("vs:sessao"), "sair apaga tudo do aparelho " + JSON.stringify(left));
  await a.goto(B + "/criar-conta");
  await a.getByLabel("Nome").fill("Beto");
  await a.getByLabel("E-mail").fill("b" + mail);
  await a.getByLabel("Senha").fill("outra frase bem longa");
  await a.getByRole("button", { name: "Criar conta" }).click();
  await a.waitForURL("**/painel");
  await a.getByText("Em dia").waitFor();
  ok(
    !(await row(a, "Livro").count()) && (await a.getByText("Vamos ver para onde").isVisible()),
    "outra conta não vê nada da primeira"
  );
  await cb.clearCookies();
  await b.reload();
  await b.getByText("Sua sessão terminou").waitFor();
  ok(await row(b, "Livro").isVisible(), "sessão vencida avisa e mantém os dados");
  await add(b, "revista 9");
  await b.getByRole("link", { name: "Entrar" }).click();
  await b.getByLabel("E-mail").fill("b" + mail);
  await b.getByLabel("Senha").fill("outra frase bem longa");
  await b.getByRole("button", { name: "Entrar" }).click();
  await b.getByText("que não subiu").waitFor();
  ok(true, "não troca de conta com mudanças por enviar");
  await b.getByLabel("E-mail").fill(mail);
  await b.getByLabel("Senha").fill("uma frase bem longa");
  await b.getByRole("button", { name: "Entrar" }).click();
  await b.waitForURL("**/painel");
  await b.getByText("Em dia").waitFor({ timeout: 10000 });
  await row(b, "Revista").waitFor();
  ok(true, "entrar de novo envia o que esperava");
  await a.goto(B + "/conta");
  await a.getByRole("button", { name: "Excluir a conta" }).click();
  await a.getByLabel("Sua senha").fill("errada errada");
  await a.getByRole("dialog").getByRole("button", { name: "Excluir a conta" }).click();
  await a.getByText("A senha não confere").first().waitFor();
  await a.getByLabel("Sua senha").fill("outra frase bem longa");
  await a.getByRole("dialog").getByRole("button", { name: "Excluir a conta" }).click();
  await a.waitForURL(B + "/");
  ok(true, "conta excluída com a senha certa");
  await br.close();
  console.log(fails ? fails + " falhas" : "tudo certo");
  process.exit(fails ? 1 : 0);
})().catch((e) => {
  console.log("PAROU:", e.message.slice(0, 700));
  process.exit(1);
});
