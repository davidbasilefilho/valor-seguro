import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { useState, useSyncExternalStore } from "react";

import { Button, buttonClass } from "../components/ui/button";
import { EntryField } from "../components/ui/entry-field";
import { budgetStatus } from "../domain/budgets";
import { colorVar } from "../domain/colors";
import { addDays, formatDay, formatDayShort, today } from "../domain/dates";
import { formatMoney } from "../domain/money";
import { parseQuickEntry, splitEntries, type QuickEntry } from "../domain/quick-entry";
import { STARTER_TAGS } from "../domain/starter-tags";
import { spendByTag, totalsOf } from "../domain/summary";
import type { Budget, Tag, Transaction } from "../domain/types";
import { Bar } from "../ui/bar";
import { Brand } from "../ui/brand";
import { MoneyFigure } from "../ui/money-figure";
import { Phrase } from "../ui/phrase";
import { TagName } from "../ui/tag-mark";
import { Texture } from "../ui/texture";
import { BudgetMeter } from "./budget-meter";
import { draftOf } from "./draft";
import { useSessionKind } from "./session-kind";
import { quickText } from "./stores";

/** O que só faz falta depois de a pessoa decidir usar. */
const loadApp = () => Promise.all([import("../data/account"), import("../data/actions"), import("../data/current")]);

/** Os rótulos com que o app começa, para a demonstração entender `#mercado`. */
const TAGS: readonly Tag[] = STARTER_TAGS.map((tag) => ({ ...tag, id: tag.name }));
const EXAMPLE = "mercado R$ 84,90 ontem #mercado";
const MORE = ["cinema R$ 62,00 sábado #lazer", "táxi R$ 23,40 #transporte", "salário R$ 4.200,00 dia 5 #salário"];
const EXAMPLES = [EXAMPLE, ...MORE];

/** O mês de exemplo: o que foi, quanto, há quantos dias e o rótulo. */
const MONTH: readonly (readonly [string, number, number, string, "income"?])[] = [
  ["Salário", 320000, 1, "Salário", "income"],
  ["Almoço com a Bia", 4850, 2, "Restaurantes"],
  ["Farmácia", 3790, 3, "Saúde"],
  ["Recarga do bilhete", 5000, 5, "Transporte"],
  ["Conta de luz", 16840, 6, "Casa"],
  ["Cinema", 6200, 7, "Lazer"],
  ["Compra do mês", 41260, 8, "Mercado"],
] as const;

/** O limite do exemplo: quanto a pessoa quer gastar no mês, contando tudo. */
const LIMIT = 240000;

const order = (index: number) => ({ "--ordem": index }) as React.CSSProperties;

export function Landing() {
  const navigate = useNavigate();
  const [text, setText] = useState(EXAMPLE);
  // A página é feita na publicação: a data de verdade só existe no navegador.
  const day = useSyncExternalStore(
    () => () => {},
    today,
    () => "2026-01-02"
  );
  const session = useSessionKind();
  const entry = parseQuickEntry(text, { today: day, tags: TAGS, history: [] });
  const several = splitEntries(text, { today: day, tags: TAGS, history: [] });
  const entries = several.length > 0 ? several : [entry];
  const shown = { ...entry, parts: entries.flatMap(({ parts }) => parts) };

  const start = async () => {
    const [{ startAsGuest }, { addTransaction }, { openSpace, spaceStore }] = await loadApp();
    if (!(await openSpace())) await startAsGuest();
    const space = spaceStore.state;
    // O exemplo intocado não é um gasto da pessoa.
    if (space && !EXAMPLES.includes(text)) {
      // Sem valor não dá para lançar: a frase vai junto, para a pessoa terminar no painel.
      if (entry.amountCents === null) quickText.setState(() => text);
      else
        for (const one of entries) {
          const { tagIds, ...draft } = draftOf(one, TAGS);
          addTransaction(space, { ...draft, tagIds: [], newTags: [...tagIds, ...draft.newTags] });
        }
    }
    await navigate({ to: "/painel" });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-faixa text-faixa-texto">
        <div className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between px-5 md:px-8">
          <Brand className="text-inherit [&_span]:text-inherit" />
          <Link
            to="/entrar"
            className={buttonClass({ variant: "faixa", className: "-mr-4 border-transparent text-base" })}>
            Entrar
          </Link>
        </div>
      </header>
      <main className="flex-1">
        <div className="relative isolate overflow-hidden bg-faixa text-faixa-texto">
          <Texture className="opacity-15" />
          <div className="mx-auto w-full max-w-6xl px-5 pt-8 pb-28 md:px-8 md:pt-10 md:pb-32">
            <h1 className="max-w-4xl chegar text-[clamp(2.25rem,5.6vw,4.25rem)] leading-[1.04] titulo">
              Saiba para onde vai o seu dinheiro
            </h1>
            <p className="mt-4 max-w-[52ch] chegar text-lg text-faixa-texto/85" style={order(1)}>
              Anote o que você gasta e recebe em segundos, e veja no mesmo instante quanto sobra e quanto ainda dá para
              gastar.
            </p>
            {/* O foco só adianta o download do app. */}
            {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
            <form
              className="mt-8 chegar"
              style={order(2)}
              onFocus={() => void loadApp()}
              onSubmit={(event) => {
                event.preventDefault();
                void start();
              }}>
              <EntryField
                id="experimente"
                label="Experimente: escreva um gasto ou uma entrada"
                text={text}
                entry={shown}
                tags={TAGS}
                onText={setText}
                // O exemplo sai com a primeira letra, sem precisar apagar.
                selectOnFocus={EXAMPLES.includes(text)}
                className="border-transparent focus-within:border-moeda">
                <Button type="submit" size="lg" className="w-full sm:w-auto md:h-14 md:px-7 md:text-lg">
                  {session ? "Abrir o painel" : "Começar a usar"}
                </Button>
              </EntryField>
              <div className="mt-3 flex flex-wrap items-center gap-2 py-1">
                <span className="mr-1 w-full text-sm sm:w-auto">Outros exemplos</span>
                {MORE.map((example) => (
                  <Button
                    key={example}
                    variant="faixa"
                    size="sm"
                    aria-pressed={text === example}
                    onClick={() => setText(example)}
                    className="font-normal aria-pressed:border-faixa-texto aria-pressed:bg-faixa-texto/15">
                    <Phrase
                      text={example}
                      entry={parseQuickEntry(example, { today: day, tags: TAGS, history: [] })}
                      tags={TAGS}
                    />
                  </Button>
                ))}
              </div>
            </form>
          </div>
        </div>
        <div className="mx-auto -mt-20 w-full max-w-6xl px-5 md:px-8">
          <div className="chegar" style={order(3)}>
            <SampleMonth entries={entries} day={day} />
          </div>
          <section className="flex flex-wrap items-center justify-between gap-x-10 gap-y-6 py-14 md:py-20">
            <div>
              <h2 className="text-2xl titulo md:text-3xl">O próximo mês começa com o gasto de hoje</h2>
              <p className="mt-2 max-w-[52ch] text-muted-foreground">
                Não precisa de planilha nem de conta: comece agora, e crie uma conta só se quiser usar em outro
                aparelho.
              </p>
            </div>
            <Button size="lg" onClick={() => void start()}>
              {session ? "Abrir o painel" : "Começar a usar"}
            </Button>
          </section>
        </div>
      </main>
    </div>
  );
}

const sample = (day: string): Transaction[] =>
  MONTH.map(([title, amountCents, ago, tag, kind]) => ({
    id: title,
    title,
    amountCents,
    kind: kind ?? "expense",
    notes: "",
    date: addDays(day, -ago),
    tagIds: [tag],
    createdAt: 0,
  }));

/** Um mês inventado com o que a pessoa está escrevendo já dentro dele. */
function SampleMonth({ entries, day }: { entries: readonly QuickEntry[]; day: string }) {
  const newNames = new Set(entries.flatMap((entry) => entry.newTags));
  const newTags: Tag[] = [...newNames].map((name) => ({ id: name, name, color: "lobo" }));
  const tags = [...TAGS, ...newTags];
  const written = entries.map((entry, index): Transaction => ({
    id: `escrito-${index}`,
    kind: entry.kind,
    date: entry.date,
    title: entry.title || "Sem título",
    amountCents: entry.amountCents ?? 0,
    notes: "",
    tagIds: [...entry.tagIds, ...entry.newTags],
    createdAt: 1,
  }));
  const missing = entries.some((entry) => entry.amountCents === null);
  const month = [...written, ...sample(day)];
  const { incomeCents, expenseCents } = totalsOf(month);
  const spend = spendByTag(month, tags).filter(({ cents }) => cents > 0);
  const start = month.reduce((first, { date }) => (date < first ? date : first), day);
  // O período do exemplo começa no primeiro gasto dele, para a conta por dia fazer sentido em qualquer dia do mês.
  const budget: Budget = {
    id: "limite",
    name: "Limite do mês",
    limitCents: LIMIT,
    tagIds: [],
    range: { start, end: addDays(day, 18) },
    createdAt: 0,
  };
  return (
    <section
      aria-label="Um mês de exemplo com o seu gasto"
      className="grid gap-x-12 rounded-lg border bg-card p-4 md:grid-cols-[1.25fr_1fr] md:p-7">
      <div className="min-w-0">
        <h2 className="mb-3 px-3 text-lg titulo">Um mês de exemplo</h2>
        <ul>
          {month.map((item) => (
            <li
              key={item.id}
              className={cn(
                "flex min-h-14 items-center justify-between gap-4 rounded-md px-3 py-2",
                written.includes(item) && "bg-primary/10 ring-1 ring-primary/30"
              )}>
              <div className="min-w-0">
                <p className="truncate font-medium">{item.title}</p>
                <p className="flex min-w-0 flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                  {written.includes(item) ? formatDay(item.date, day) : formatDayShort(item.date)}
                  {tags
                    .filter((tag) => item.tagIds.includes(tag.id))
                    .map((tag) => (
                      <TagName key={tag.id} tag={tag} />
                    ))}
                </p>
              </div>
              <p
                className={cn(
                  "shrink-0 font-semibold valores",
                  item.kind === "income" && "text-entrada",
                  written.includes(item) && missing && "font-normal"
                )}>
                {written.includes(item) && missing
                  ? "falta o valor"
                  : `${item.kind === "income" ? "+" : "-"}${formatMoney(item.amountCents)}`}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-6 min-w-0 border-t px-3 pt-6 md:mt-0 md:border-t-0 md:border-l md:py-1 md:pr-0 md:pl-10">
        <h3 className="text-muted-foreground">Quanto sobra?</h3>
        <MoneyFigure
          cents={incomeCents - expenseCents}
          className="mt-1 block text-[clamp(2rem,4vw,2.75rem)] leading-tight"
        />
        <h3 className="mt-7 mb-3 text-muted-foreground">Quanto ainda dá para gastar?</h3>
        <BudgetMeter budget={budget} status={budgetStatus(budget, month, day)} />
        <h3 className="mt-7 mb-3 text-muted-foreground">Para onde foi?</h3>
        <ul className="grid gap-3">
          {spend.slice(0, 5).map(({ tag, cents }) => (
            <li key={tag?.id ?? "sem"}>
              <p className="flex justify-between gap-4 text-sm">
                <span className="truncate">{tag?.name ?? "Sem rótulo"}</span>
                <span className="shrink-0 font-medium valores">{formatMoney(cents)}</span>
              </p>
              <Bar share={cents / expenseCents} color={colorVar(tag?.color ?? "lobo")} className="mt-1" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
