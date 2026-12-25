import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Activity, lazy, Suspense, useDeferredValue, ViewTransition } from "react";

import { buttonClass } from "../components/ui/button";
import { Collapsible } from "../components/ui/collapsible";
import { itemClass } from "../components/ui/item";
import { Table } from "../components/ui/table";
import { useBudgets, useTags, useToday, useTransactions } from "../data/hooks";
import { budgetStatus } from "../domain/budgets";
import { colorVar } from "../domain/colors";
import { addMonths, formatMonth, formatMonthName, monthOf, monthRange } from "../domain/dates";
import { formatMoney, formatMoneyRound } from "../domain/money";
import {
  cumulativeSpend,
  dailySpend,
  inMonth,
  monthlyTotals,
  spendByTag,
  totalsOf,
  type TagSpend,
} from "../domain/summary";
import { Bar } from "../ui/bar";
import { Section } from "../ui/section";
import { BudgetMeter } from "./budget-meter";
import { MonthNote } from "./month-note";
import { TransactionRow } from "./transaction-row";
import { Welcome } from "./welcome";

// Os gráficos vêm num pedaço à parte: os números do mês não esperam por eles.
const PaceChart = lazy(() => import("../ui/charts").then((module) => ({ default: module.PaceChart })));
const MonthsChart = lazy(() => import("../ui/charts").then((module) => ({ default: module.MonthsChart })));

const more = buttonClass({ variant: "link", size: "inline", className: "min-h-11 text-sm md:min-h-0" });
const chartSpace = <div className="h-55" />;

export function Dashboard({ month: asked }: { month: string | undefined }) {
  const transactions = useTransactions();
  const tags = useTags();
  const today = useToday();
  const currentMonth = monthOf(today);
  const month = asked && asked < currentMonth ? asked : currentMonth;
  // Adiado para o React animar a chegada e a saída das linhas.
  const own = useDeferredValue(inMonth(transactions, month));
  const spend = spendByTag(own, tags);
  if (transactions.length === 0) return <Welcome />;
  return (
    <div className="grid gap-10">
      <MonthNote
        key={month}
        month={month}
        currentMonth={currentMonth}
        totals={totalsOf(own)}
        days={dailySpend(own, month)}
      />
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
          <ul className="-mx-3">
            {own.slice(0, 6).map((item) => (
              <ViewTransition key={item.id}>
                <li>
                  <TransactionRow item={item} tags={tags} showDay />
                </li>
              </ViewTransition>
            ))}
          </ul>
          <Activity mode={own.length === 0 ? "visible" : "hidden"}>
            <p className="text-muted-foreground">Nada lançado em {formatMonth(month)}.</p>
          </Activity>
        </Section>
      </div>
    </div>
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
        <p className="text-muted-foreground">Nenhum gasto em {formatMonth(month)}.</p>
      </Activity>
      <ul className="-mx-3 grid gap-1">
        {shown.map(({ tag, cents }) => (
          <li key={tag?.id ?? "sem"}>
            <Link
              to="/lancamentos"
              search={{ mes: month, rotulo: tag?.id ?? "sem", tipo: "expense" }}
              className={cn(itemClass, "grid gap-1.5")}>
              <span className="flex items-baseline justify-between gap-4">
                <span className="truncate">{tag?.name ?? "Sem rótulo"}</span>
                <span className="valores">
                  <span className="mr-3 text-sm text-muted-foreground">{Math.round((cents / total) * 100)}%</span>
                  <span className="font-semibold">{formatMoney(cents)}</span>
                </span>
              </span>
              <Bar share={cents / largest} color={tag ? colorVar(tag.color) : "var(--input)"} />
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
          <span aria-hidden className="size-2.5 rounded-full bg-(--entrada-marca)" />
          Entrou
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden className="size-2.5 rounded-full bg-(--saida-marca)" />
          Saiu
        </li>
      </ul>
      <Collapsible title="Ver os valores" className="mt-2">
        <Table
          head={["Mês", "Entrou", "Saiu"]}
          rows={months.map((item) => [
            formatMonth(item.month),
            formatMoney(item.incomeCents),
            formatMoney(item.expenseCents),
          ])}
        />
      </Collapsible>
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
