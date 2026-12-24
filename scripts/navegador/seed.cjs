// povoa o IndexedDB do visitante com meses de dados plausíveis
module.exports = async (page) =>
  page.evaluate(async () => {
    const id = JSON.parse(localStorage["vs:sessao"]).id;
    const db = await new Promise((ok) => {
      const r = indexedDB.open("valor-seguro:" + id, 1);
      r.onsuccess = () => ok(r.result);
    });
    const tags = await new Promise((ok) => {
      const r = db.transaction("tags").objectStore("tags").getAll();
      r.onsuccess = () => ok(r.result);
    });
    const t = (n) => tags.find((x) => x.name === n).id;
    const day = (m, d) => {
      const x = new Date();
      x.setDate(1);
      x.setMonth(x.getMonth() - m);
      const last = new Date(x.getFullYear(), x.getMonth() + 1, 0).getDate();
      x.setDate(Math.min(d, last));
      return x.toLocaleDateString("sv");
    };
    const tx = db.transaction(["transactions", "budgets"], "readwrite");
    const s = tx.objectStore("transactions");
    let n = 0;
    const now = new Date().getDate();
    const add = (m, d, title, cents, tag, kind = "expense") => {
      if (m === 0 && d > now) return;
      n++;
      s.put({
        id: crypto.randomUUID(),
        title,
        notes: "",
        kind,
        amountCents: cents,
        date: day(m, d),
        tagIds: tag ? [t(tag)] : [],
        createdAt: Date.now() - m * 3e9 + d * 1e6 + n,
      });
    };
    for (let m = 0; m < 7; m++) {
      const f = 1 + ((m * 37) % 11) / 30;
      add(m, 5, "Salário", 620000, "Salário", "income");
      if (m % 3 === 1) add(m, 18, "Freela de site", 90000, "Salário", "income");
      add(m, 6, "Aluguel", 185000, "Casa");
      add(m, 10, "Conta de luz", Math.round(14230 * f), "Casa");
      add(m, 12, "Internet", 9990, "Casa");
      for (const d of [2, 9, 16, 23]) add(m, d, "Mercado", Math.round((21000 + d * 410) * f), "Mercado");
      for (const d of [3, 11, 20, 27]) add(m, d, "Padaria", Math.round(1850 * f), "Mercado");
      for (const d of [1, 8, 15, 22]) add(m, d, "Recarga do bilhete", 5000, "Transporte");
      add(m, 14, "Farmácia", Math.round(6740 * f), "Saúde");
      add(m, 7, "Cinema com a Bia", 6200, "Lazer");
      add(m, 21, "Show no parque", Math.round(12000 * f), "Lazer");
      for (const d of [4, 13, 19, 24])
        add(m, d, d === 19 ? "Pizza de sexta" : "Almoço fora", Math.round((3890 + d * 90) * f), "Restaurantes");
      add(m, 17, "Presente da Lu", 9900, null);
    }
    const b = tx.objectStore("budgets");
    const bud = (name, limitCents, tag) =>
      b.put({
        id: crypto.randomUUID(),
        name,
        limitCents,
        tagIds: tag ? [t(tag)] : [],
        range: null,
        createdAt: Date.now() + n++,
      });
    bud("Mercado", 140000, "Mercado");
    bud("Restaurantes", 20000, "Restaurantes");
    bud("Tudo do mês", 480000, null);
    await new Promise((ok) => (tx.oncomplete = ok));
    db.close();
  });
