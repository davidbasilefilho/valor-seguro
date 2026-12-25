import { Link, useNavigate } from "@tanstack/react-router";
import { cn } from "cn";
import { useState, useSyncExternalStore } from "react";

import { Button, buttonClass } from "../components/ui/button";
import { EntryField } from "../components/ui/entry-field";
import { budgetStatus } from "../domain/budgets";
import { colorVar } from "../domain/colors";
import { today } from "../domain/dates";
import { formatMoney } from "../domain/money";
import { parseQuickEntry, splitEntries, type QuickEntry } from "../domain/quick-entry";
import { spendByTag, totalsOf } from "../domain/summary";
import type { Tag, Transaction } from "../domain/types";
import { Bar } from "../ui/bar";
import { Brand } from "../ui/brand";
import { amountMissing } from "../ui/entry-parts";
import { MoneyFigure } from "../ui/money-figure";
import { Phrase } from "../ui/phrase";
import { Texture } from "../ui/texture";
import { BudgetMeter } from "./budget-meter";
import { draftOf } from "./draft";
import { SAMPLE_TAGS, sampleBudget, sampleMonth, SampleRow } from "./sample";
import { useSessionKind } from "./session-kind";
import { quickText } from "./stores";

/** O que só faz falta depois de a pessoa decidir usar. */
const loadApp = () => Promise.all([import("../data/account"), import("../data/actions"), import("../data/current")]);

const EXAMPLE = "mercado R$ 84,90 ontem #mercado";
const MORE = ["cinema R$ 62,00 sábado #lazer", "táxi R$ 23,40 #transporte", "salário R$ 4.200,00 dia 5 #salário"];

/** O limite do exemplo: quanto a pessoa quer gastar no mês, contando tudo. */
const LIMIT = 240000;

const order = (index: number) => ({ "--ordem": index }) as React.CSSProperties;

export function Landing() {
  const navigate = useNavigate();
  // O campo começa vazio, com o exemplo só desenhado: quem escreve antes de a página acabar de carregar não perde nada.
  const [text, setText] = useState("");
  const [example, setExample] = useState(EXAMPLE);
  const phrase = text.trim() ? text : example;
  // A página é feita na publicação: a data de verdade só existe no navegador.
  const day = useSyncExternalStore(
    () => () => {},
    today,
    () => "2026-01-02"
  );
  const session = useSessionKind();
  const entry = parseQuickEntry(phrase, { today: day, tags: SAMPLE_TAGS, history: [] });
  const several = splitEntries(phrase, { today: day, tags: SAMPLE_TAGS, history: [] });
  const entries = several.length > 0 ? several : [entry];
  const shown = { ...entry, parts: entries.flatMap(({ parts }) => parts) };

  const start = async () => {
    const [{ startAsGuest }, { addTransaction }, { openSpace, spaceStore }] = await loadApp();
    if (!(await openSpace())) await startAsGuest();
    const space = spaceStore.state;
    // O exemplo intocado não é um gasto da pessoa.
    if (space && text.trim()) {
      // Sem valor não dá para lançar: a frase vai junto, para a pessoa terminar no painel.
      if (entry.amountCents === null) quickText.setState(() => text);
      else
        for (const one of entries) {
          const { tagIds, ...draft } = draftOf(one, SAMPLE_TAGS);
          addTransaction(space, { ...draft, tagIds: [], newTags: [...tagIds, ...draft.newTags] });
        }
    }
    await navigate({ to: "/painel" });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="bg-faixa text-faixa-texto">
        <div className="folha flex h-16 items-center justify-between">
          <Brand />
          <Link
            to={session ? "/painel" : "/entrar"}
            className={buttonClass({ variant: "faixaLeve", className: "-mr-4 text-base" })}>
            {session ? "Painel" : "Entrar"}
          </Link>
        </div>
      </header>
      <main className="flex-1">
        <div className="relative isolate overflow-hidden bg-faixa text-faixa-texto">
          <Texture className="textura opacity-15" />
          <div className="folha pt-8 pb-10 md:pt-12 md:pb-16">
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
                tags={SAMPLE_TAGS}
                onText={setText}
                example={example}
                className="border-transparent focus-within:border-faixa-foco">
                <Button type="submit" size="lg" className="w-full sm:w-auto md:px-7 md:text-lg">
                  {session ? "Abrir o painel" : "Começar a usar"}
                </Button>
              </EntryField>
              <div className="mt-3 flex flex-wrap items-center gap-2 py-1">
                <span className="mr-1 w-full text-sm sm:w-auto">Outros exemplos</span>
                {MORE.map((other) => (
                  <Button
                    key={other}
                    variant="faixa"
                    size="sm"
                    aria-pressed={!text && example === other}
                    onClick={() => {
                      setText("");
                      setExample(other);
                    }}
                    className="font-normal aria-pressed:border-faixa-texto aria-pressed:bg-faixa-texto/15">
                    <Phrase
                      text={other}
                      entry={parseQuickEntry(other, { today: day, tags: SAMPLE_TAGS, history: [] })}
                      tags={SAMPLE_TAGS}
                    />
                  </Button>
                ))}
              </div>
            </form>
          </div>
        </div>
        <div className="folha pt-10 md:pt-14">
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

/** Um mês inventado com o que a pessoa está escrevendo já dentro dele. */
function SampleMonth({ entries, day }: { entries: readonly QuickEntry[]; day: string }) {
  const newNames = new Set(entries.flatMap((entry) => entry.newTags));
  const newTags: Tag[] = [...newNames].map((name) => ({ id: name, name, color: "lobo" }));
  const tags = [...SAMPLE_TAGS, ...newTags];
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
  const incomplete = entries.find((entry) => entry.amountCents === null);
  const missing = incomplete && amountMissing(incomplete);
  const month = [...written, ...sampleMonth(day)];
  const { incomeCents, expenseCents } = totalsOf(month);
  const spend = spendByTag(month, tags).filter(({ cents }) => cents > 0);
  const start = month.reduce((first, { date }) => (date < first ? date : first), day);
  const budget = sampleBudget(day, start, "Limite do mês", LIMIT, []);
  return (
    <section aria-label="Um mês de exemplo com o seu gasto" className="grid gap-x-16 md:grid-cols-[1.25fr_1fr]">
      <div className="min-w-0">
        <h2 className="mb-4 text-2xl titulo">Um mês de exemplo</h2>
        <ul className="-mx-3">
          {month.map((item) => (
            <SampleRow
              key={item.id}
              item={item}
              tags={tags}
              day={day}
              missing={written.includes(item) ? missing : undefined}
              className={cn("px-3", written.includes(item) && "rounded-md border-transparent bg-primary/12")}
            />
          ))}
        </ul>
      </div>
      <div className="mt-10 min-w-0 md:mt-1">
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
