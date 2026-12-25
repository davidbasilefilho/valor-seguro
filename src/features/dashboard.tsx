import { Link } from "@tanstack/react-router";
import { Activity, lazy, Suspense } from "react";

import { useBudgets, useTags, useToday, useTransactions } from "../data/hooks";
import { budgetStatus } from "../domain/budgets";
import { colorVar } from "../domain/colors";
import { addMonths, formatMonth, formatMonthName, monthOf, monthRange } from "../domain/dates";
import { formatMoney, formatMoneyRound } from "../domain/money";
import { cumulativeSpend, inMonth, monthlyTotals, spendByTag, totalsOf, type TagSpend } from "../domain/summary";
import { Section } from "../ui/section";
import { BudgetMeter } from "./budget-meter";
import { MonthNote } from "./month-note";
import { focusQuickEntry } from "./quick-entry-bar";
import { quickText } from "./stores";
import { TransactionRow } from "./transaction-row";

// Os gráficos vêm num pedaço à parte: os números do mês não esperam por eles.
const PaceChart = lazy(() => import("../ui/charts").then((module) => ({ default: module.PaceChart })));
const MonthsChart = lazy(() => import("../ui/charts").then((module) => ({ default: module.MonthsChart })));

const more =
  "rounded-md text-sm text-primary underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50";
const chartSpace = <div className="h-55" />;

export function Dashboard({ month: asked }: { month: string | undefined }) {
  const transactions = useTransactions();
  const tags = useTags();
  const today = useToday();
  const currentMonth = monthOf(today);
  const month = asked && asked < currentMonth ? asked : currentMonth;
  const own = inMonth(transactions, month);
  const spend = spendByTag(own, tags);
  return (
    <div className="grid gap-10">
      <MonthNote month={month} currentMonth={currentMonth} totals={totalsOf(own)} spend={spend} />
      {transactions.length === 0 ? (
        <FirstSteps />
      ) : (
        <div className="grid gap-x-12 gap-y-10 md:grid-cols-2">
          <Pace month={month} today={today} />
          <SpendByTag spend={spend} month={month} />
          <Months month={month} />
          <Budgets />
          <Section
            title="Últimos lançamentos"
            className="md:col-span-2"
            aside={
              <Link to="/lancamentos" search={{ mes: month }} className={more}>
                Ver todos de {formatMonthName(month)}
              </Link>
            }>
            <ul className="-mx-2">
              {own.slice(0, 6).map((item) => (
                <li key={item.id}>
                  <TransactionRow item={item} tags={tags} showDay />
                </li>
              ))}
            </ul>
            <Activity mode={own.length === 0 ? "visible" : "hidden"}>
              <p className="text-muted-foreground">Nada lançado em {formatMonth(month)}.</p>
            </Activity>
          </Section>
        </div>
      )}
    </div>
  );
}

const EXAMPLES = ["mercado 84,90 #mercado", "ônibus 5,20 ontem #transporte", "salário 4.200 dia 5 #salário"];

function FirstSteps() {
  return (
    <Section title="Comece por um gasto de hoje">
      <p className="max-w-prose text-muted-foreground">
        Escreva como você contaria para alguém: o que foi, quanto custou e, se quiser, o dia e um rótulo. Toque num
        exemplo para ver como fica.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {EXAMPLES.map((example) => (
          <li key={example}>
            <button
              type="button"
              onClick={() => {
                quickText.setState(() => example);
                focusQuickEntry();
              }}
              className="h-11 rounded-md border bg-card px-4 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
              {example}
            </button>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Pace({ month, today }: { month: string; today: string }) {
  const transactions = useTransactions();
  const previousMonth = addMonths(month, -1);
  const current = cumulativeSpend(transactions, month, today);
  const previous = cumulativeSpend(transactions, previousMonth, today);
  const day = current.length;
  const spent = current.at(-1)?.cents ?? 0;
  const running = today <= monthRange(month).end;
  // Um mês que acabou se compara com o anterior inteiro, mesmo que um tenha 28 dias e o outro 31.
  const before = (running ? previous[Math.min(day, previous.length) - 1] : previous.at(-1))?.cents ?? 0;
  const difference = spent - before;
  const name = formatMonthName(previousMonth);
  const until = running ? ` até o dia ${day}` : "";
  return (
    <Section title="Ritmo do mês">
      <p className="mb-3 text-muted-foreground">
        {before === 0
          ? `Você gastou ${formatMoneyRound(spent)}${until}.`
          : difference === 0
            ? `O mesmo que em ${name}${until}.`
            : `${formatMoneyRound(Math.abs(difference))} ${difference > 0 ? "a mais" : "a menos"} que em ${name}${until}.`}
      </p>
      <Suspense fallback={chartSpace}>
        <PaceChart current={current} previous={previous} month={month} previousMonth={previousMonth} />
      </Suspense>
      <ul className="mt-2 flex gap-5 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-5 bg-primary" />
          {formatMonthName(month)}
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="w-5 border-t-2 border-dotted border-muted-foreground" />
          {name}
        </li>
      </ul>
    </Section>
  );
}

function SpendByTag({ spend, month }: { spend: readonly TagSpend[]; month: string }) {
  const total = spend.reduce((sum, item) => sum + item.cents, 0);
  const largest = spend[0]?.cents ?? 1;
  const shown = spend.slice(0, 6);
  const rest = spend.slice(6).reduce((sum, item) => sum + item.cents, 0);
  return (
    <Section title="Para onde foi">
      <Activity mode={total === 0 ? "visible" : "hidden"}>
        <p className="text-muted-foreground">Nenhuma saída em {formatMonth(month)}.</p>
      </Activity>
      <ul className="-mx-2 grid gap-1">
        {shown.map(({ tag, cents }) => (
          <li key={tag?.id ?? "sem"}>
            <Link
              to="/lancamentos"
              search={{ mes: month, rotulo: tag?.id ?? "sem", tipo: "expense" }}
              className="grid gap-1.5 rounded-md px-2 py-2 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
              <span className="flex items-baseline justify-between gap-4">
                <span className="truncate">{tag?.name ?? "Sem rótulo"}</span>
                <span className="valores">
                  <span className="mr-3 text-sm text-muted-foreground">{Math.round((cents / total) * 100)}%</span>
                  <span className="font-semibold">{formatMoney(cents)}</span>
                </span>
              </span>
              <span
                aria-hidden
                className="h-2 min-w-1 rounded-r-sm"
                style={{ width: `${(cents / largest) * 100}%`, background: tag ? colorVar(tag.color) : "var(--input)" }}
              />
            </Link>
          </li>
        ))}
      </ul>
      <Activity mode={rest > 0 ? "visible" : "hidden"}>
        <p className="mt-2 text-sm text-muted-foreground">Outros rótulos somam {formatMoney(rest)}.</p>
      </Activity>
    </Section>
  );
}

function Months({ month }: { month: string }) {
  const months = monthlyTotals(useTransactions(), month, 6);
  return (
    <Section title="Últimos seis meses">
      <Suspense fallback={chartSpace}>
        <MonthsChart months={months} />
      </Suspense>
      <ul className="mt-2 flex gap-5 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-xs bg-(--entrada-marca)" />
          Entrou
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-xs bg-(--saida-marca)" />
          Saiu
        </li>
      </ul>
      <details className="mt-3 text-sm">
        <summary className="w-fit cursor-pointer rounded-sm text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
          Ver os valores
        </summary>
        <table className="mt-2 w-full valores">
          <thead>
            <tr className="text-left text-muted-foreground">
              <th className="py-1 font-normal">Mês</th>
              <th className="py-1 text-right font-normal">Entrou</th>
              <th className="py-1 text-right font-normal">Saiu</th>
            </tr>
          </thead>
          <tbody>
            {months.map((item) => (
              <tr key={item.month} className="border-t">
                <th scope="row" className="py-1.5 text-left font-normal">
                  {formatMonth(item.month)}
                </th>
                <td className="text-right">{formatMoney(item.incomeCents)}</td>
                <td className="text-right">{formatMoney(item.expenseCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </Section>
  );
}

function Budgets() {
  const budgets = useBudgets();
  const transactions = useTransactions();
  const today = useToday();
  const active = budgets
    .map((budget) => ({ budget, status: budgetStatus(budget, transactions, today) }))
    .filter(({ status }) => status.start <= today && today <= status.end)
    .toSorted((a, b) => b.status.used - a.status.used);
  return (
    <Section
      title="Orçamentos"
      aside={
        <Link to="/orcamentos" className={more}>
          {active.length === 0 ? "Criar um orçamento" : "Ver todos"}
        </Link>
      }>
      <Activity mode={active.length === 0 ? "visible" : "hidden"}>
        <p className="text-muted-foreground">
          Defina quanto quer gastar por mês, no total ou num rótulo, e acompanhe aqui quanto ainda dá por dia.
        </p>
      </Activity>
      <ul className="grid gap-6">
        {active.slice(0, 4).map(({ budget, status }) => (
          <li key={budget.id}>
            <BudgetMeter budget={budget} status={status} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
