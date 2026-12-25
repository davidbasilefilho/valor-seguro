import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { useState, useSyncExternalStore } from "react";

import { Button, buttonClass } from "../components/ui/button";
import { colorVar } from "../domain/colors";
import { addDays, formatDay, formatDayShort, today } from "../domain/dates";
import { formatMoney } from "../domain/money";
import { parseQuickEntry, type QuickEntry } from "../domain/quick-entry";
import { STARTER_TAGS } from "../domain/starter-tags";
import { spendByTag, totalsOf } from "../domain/summary";
import type { Tag, Transaction } from "../domain/types";
import { Brand } from "../ui/brand";
import { TagName } from "../ui/tag-mark";
import { draftOf } from "./draft";

/** O que só faz falta depois de a pessoa decidir usar. */
const loadApp = () => Promise.all([import("../data/account"), import("../data/actions"), import("../data/current")]);

/** Os rótulos com que o app começa, para a demonstração entender `#mercado`. */
const TAGS: readonly Tag[] = STARTER_TAGS.map((tag) => ({ ...tag, id: tag.name }));
const EXAMPLE = "mercado 84,90 ontem #mercado";
const MORE = ["cinema 62 sábado #lazer", "táxi 23,40 #transporte", "salário 4.200 dia 5 #salário"];
const EXAMPLES = [EXAMPLE, ...MORE];

/** O mês de exemplo: o que foi, quanto, há quantos dias e o rótulo. */
const MONTH = [
  ["Almoço com a Bia", 4850, 2, "Restaurantes"],
  ["Farmácia", 3790, 3, "Saúde"],
  ["Recarga do bilhete", 5000, 5, "Transporte"],
  ["Conta de luz", 16840, 6, "Casa"],
  ["Compra do mês", 41260, 8, "Mercado"],
] as const;
const INCOME = 320000;

const FACTS = [
  ["Sem conta para começar", "Seus dados ficam no aparelho. Crie uma conta quando quiser usar em mais de um."],
  ["Funciona sem internet", "O app lê do próprio aparelho e envia o que você lançou quando a conexão volta."],
  ["Orçamentos por rótulo", "Defina um limite para cada um e veja quanto ainda dá para gastar por dia."],
] as const;

export function Landing() {
  const navigate = useNavigate();
  const [text, setText] = useState(EXAMPLE);
  // A página é feita na publicação: a data de verdade só existe no navegador.
  const day = useSyncExternalStore(
    () => () => {},
    today,
    () => "2026-01-02"
  );
  const entry = parseQuickEntry(text, { today: day, tags: TAGS, history: [] });

  const start = async () => {
    const [{ startAsGuest }, { addTransaction }, { spaceStore }] = await loadApp();
    await startAsGuest();
    const space = spaceStore.state;
    // O exemplo intocado não é um gasto da pessoa.
    if (space && entry.amountCents !== null && !EXAMPLES.includes(text)) {
      const { tagIds, ...draft } = draftOf(entry, TAGS);
      addTransaction(space, { ...draft, tagIds: [], newTags: [...tagIds, ...draft.newTags] });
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
            className={buttonClass({
              variant: "ghost",
              className:
                "-mr-4 h-11 px-4 text-base hover:bg-faixa-texto/10 hover:text-inherit dark:hover:bg-faixa-texto/10",
            })}>
            Entrar
          </Link>
        </div>
      </header>
      <main className="flex-1">
        <div className="bg-faixa text-faixa-texto">
          <div className="mx-auto w-full max-w-6xl px-5 pt-8 pb-28 md:px-8 md:pt-10 md:pb-32">
            <h1 className="max-w-4xl text-[clamp(2.25rem,5.4vw,4rem)] leading-[1.04] titulo">
              Anote seus gastos como quem manda mensagem
            </h1>
            {/* O foco só adianta o download do app. */}
            {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
            <form
              className="mt-7 md:mt-9"
              onFocus={() => void loadApp()}
              onSubmit={(event) => {
                event.preventDefault();
                void start();
              }}>
              <label htmlFor="experimente" className="md:text-lg">
                Escreva um gasto e veja onde ele entra
              </label>
              <div className="mt-3 flex flex-col gap-2 rounded-lg bg-card p-2 text-foreground transition-shadow focus-within:shadow-[inset_0_-4px_0_var(--realce)] md:flex-row md:items-center">
                <input
                  id="experimente"
                  value={text}
                  maxLength={200}
                  autoComplete="off"
                  autoCapitalize="none"
                  // O exemplo sai com a primeira letra, sem precisar apagar.
                  onFocus={(event) => EXAMPLES.includes(text) && event.target.select()}
                  onChange={(event) => setText(event.target.value)}
                  className="h-14 w-full min-w-0 bg-transparent px-3 text-xl outline-none md:h-16 md:flex-1 md:px-4 md:text-3xl"
                />
                <Button type="submit" size="lg" className="h-14 px-7 text-lg">
                  Começar a usar
                </Button>
              </div>
              <div className="-mx-5 mt-4 flex [scrollbar-width:none] items-center gap-2 overflow-x-auto px-5 py-1 md:mx-0 md:px-0">
                <span className="mr-1 hidden shrink-0 sm:block">Outros exemplos</span>
                {MORE.map((example) => (
                  <button
                    key={example}
                    type="button"
                    aria-pressed={text === example}
                    onClick={() => setText(example)}
                    className="h-11 shrink-0 rounded-md border border-faixa-texto/35 px-3 text-sm outline-none hover:bg-faixa-texto/10 focus-visible:ring-3 focus-visible:ring-faixa-texto/50 active:bg-faixa-texto/20 aria-pressed:border-faixa-texto aria-pressed:bg-faixa-texto/15 md:h-9">
                    {example}
                  </button>
                ))}
              </div>
            </form>
          </div>
        </div>
        <div className="mx-auto -mt-20 w-full max-w-6xl px-5 md:px-8">
          <SampleMonth entry={entry} day={day} />
          <ul className="grid gap-x-12 gap-y-8 py-12 md:grid-cols-3 md:py-16">
            {FACTS.map(([title, body]) => (
              <li key={title}>
                <h2 className="text-lg titulo">{title}</h2>
                <p className="mt-1.5 text-muted-foreground">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </main>
    </div>
  );
}

const sample = (day: string): Transaction[] =>
  MONTH.map(([title, amountCents, ago, tag]) => ({
    id: title,
    title,
    amountCents,
    kind: "expense",
    notes: "",
    date: addDays(day, -ago),
    tagIds: [tag],
    createdAt: 0,
  }));

/** Um mês inventado com o gasto que a pessoa está escrevendo já dentro dele. */
function SampleMonth({ entry, day }: { entry: QuickEntry; day: string }) {
  const newTags: Tag[] = entry.newTags.map((name) => ({ id: name, name, color: "lobo" }));
  const tags = [...TAGS, ...newTags];
  const written: Transaction = {
    ...entry,
    id: "escrito",
    title: entry.title || "Sem título",
    amountCents: entry.amountCents ?? 0,
    notes: "",
    tagIds: [...entry.tagIds, ...entry.newTags],
    createdAt: 1,
  };
  const month = [written, ...sample(day)];
  const { incomeCents, expenseCents } = totalsOf(month);
  const income = INCOME + incomeCents;
  const spend = spendByTag(month, tags).filter(({ cents }) => cents > 0);
  const most = spend[0]?.cents ?? 1;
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
                "flex min-h-15 items-center justify-between gap-4 rounded-md px-3 py-2",
                item === written && "bg-realce/30 dark:bg-realce/20"
              )}>
              <div className="min-w-0">
                <p className="truncate font-medium">{item.title}</p>
                <p className="flex min-w-0 flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
                  {item === written ? formatDay(item.date, day) : formatDayShort(item.date)}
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
                  item === written && entry.amountCents === null && "font-normal"
                )}>
                {item === written && entry.amountCents === null
                  ? "falta o valor"
                  : `${item.kind === "income" ? "+ " : ""}${formatMoney(item.amountCents)}`}
              </p>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-6 min-w-0 border-t px-3 pt-6 md:mt-0 md:border-t-0 md:border-l md:py-1 md:pr-0 md:pl-10">
        <p className="text-muted-foreground">Sobra até agora</p>
        <p className="mt-1 text-[clamp(2rem,4vw,2.75rem)] leading-tight figura">{formatMoney(income - expenseCents)}</p>
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
          <div>
            <dt className="text-sm text-muted-foreground">Entrou</dt>
            <dd className="font-semibold text-entrada valores">{formatMoney(income)}</dd>
          </div>
          <div>
            <dt className="text-sm text-muted-foreground">Saiu</dt>
            <dd className="font-semibold valores">{formatMoney(expenseCents)}</dd>
          </div>
        </dl>
        <h3 className="mt-7 mb-3 titulo">Para onde foi</h3>
        <ul className="grid gap-3">
          {spend.slice(0, 5).map(({ tag, cents }) => (
            <li key={tag?.id ?? "sem"}>
              <p className="flex justify-between gap-4 text-sm">
                <span className="truncate">{tag?.name ?? "Sem rótulo"}</span>
                <span className="shrink-0 font-medium valores">{formatMoney(cents)}</span>
              </p>
              <span
                aria-hidden
                className="mt-1 block h-2 origin-left rounded-r-sm transition-transform duration-300 ease-out"
                style={{ background: colorVar(tag?.color ?? "lobo"), transform: `scaleX(${cents / most})` }}
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
