const { chromium } = require("playwright");
const seed = require("./seed.js");
const B = process.env.BASE || "http://localhost:3000";
(async () => {
  const br = await chromium.launch();
  const c = await br.newContext({ viewport: { width: 1280, height: 860 }, locale: "pt-BR" });
  const p = await c.newPage();
  p.on("pageerror", (e) => console.log("ERR", e.message.slice(0, 400)));
  p.on("console", (m) => ["error", "warning"].includes(m.type()) && console.log(m.type(), m.text().slice(0, 500)));
  await p.goto(B + "/");
  await p.waitForTimeout(1500);
  await p.screenshot({ path: "shots/capa.png" });
  await p.getByRole("button", { name: "Começar a usar" }).click();
  await p.waitForURL("**/painel");
  await p.waitForTimeout(1200);
  await p.screenshot({ path: "shots/vazio.png" });
  await seed(p);
  await p.goto(B + "/painel");
  await p.waitForTimeout(2000);
  await p.screenshot({ path: "shots/painel.png", fullPage: true });
  await p.fill("#lancar", "farmácia 32,50 ontem #sa");
  await p.waitForTimeout(200);
  await p.screenshot({ path: "shots/lancar.png", clip: { x: 0, y: 0, width: 1280, height: 400 } });
  await p.fill("#lancar", "");
  for (const r of ["lancamentos", "orcamentos", "rotulos", "conta"]) {
    await p.goto(B + "/" + r);
    await p.waitForTimeout(800);
    await p.screenshot({ path: `shots/${r}.png` });
  }
  await p.goto(B + "/lancamentos");
  await p
    .getByRole("button", { name: /Mercado/ })
    .first()
    .click();
  await p.waitForTimeout(500);
  await p.screenshot({ path: "shots/editor.png" });
  const st = await c.storageState({ indexedDB: true });
  const m = await br.newContext({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "pt-BR",
    colorScheme: "dark",
    storageState: st,
  });
  const q = await m.newPage();
  for (const r of ["painel", "lancamentos", "orcamentos"]) {
    await q.goto(B + "/" + r);
    await q.waitForTimeout(1500);
    await q.screenshot({ path: `shots/m-${r}.png`, fullPage: r === "painel" });
  }
  await q.goto(B + "/lancamentos");
  await q.waitForTimeout(700);
  await q
    .getByRole("button", { name: /Mercado/ })
    .first()
    .click();
  await q.waitForTimeout(500);
  await q.screenshot({ path: "shots/m-editor.png" });
  await br.close();
})().catch((e) => {
  console.log("FALHOU", e.message);
  process.exit(1);
});
