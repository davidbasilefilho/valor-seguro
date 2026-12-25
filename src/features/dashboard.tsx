import { Link } from "@tanstack/react-router";
import { cn } from "cn";
import { Activity, lazy, Suspense } from "react";

import { buttonClass } from "../components/ui/button";
import { Collapsible } from "../components/ui/collapsible";
import { itemClass } from "../components/ui/item";
import { Table } from "../components/ui/table";
import { useBudgets, useTags, useToday, useTransactions } from "../data/hooks";
import { budgetStatus } from "../domain/budgets";
import { colorVar } from "../domain/colors";
import { addMonths, formatMonth, formatMonthInline, formatMonthName, monthOf, monthRange } from "../domain/dates";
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
import { Band, PageBody, Section } from "../ui/section";
import { BudgetMeter } from "./budget-meter";
import { MonthNote } from "./month-note";
import { ROW_LINE, TransactionRow } from "./transaction-row";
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
  const own = inMonth(transactions, month);
  const spend = spendByTag(own, tags);
  // No mês corrente, o que acabou de ser anotado aparece primeiro, qualquer que seja o dia dele.
  const latest = month === currentMonth ? transactions.toSorted((a, b) => b.createdAt - a.createdAt) : own;
  const months = monthlyTotals(transactions, month, 6);
  // Meses de antes do primeiro lançamento não são meses sem gasto.
  const known = months.slice(months.findIndex((item) => item.incomeCents + item.expenseCents > 0));
  const compare = known.length > 1;
  const totals = totalsOf(own);
  const current = month === currentMonth;
  // Um mês sem lançamentos não vira um painel de zeros, nem um sem gastos vira um gráfico reto.
  const empty = own.length === 0;
  const spent = totals.expenseCents > 0;
  const halves = [spent, !empty, compare].filter(Boolean).length;
  if (transactions.length === 0) return <Welcome />;
  return (
    <>
      <Band className="pt-4 pb-8 md:pt-6 md:pb-10">
        <MonthNote
          key={month}
          month={month}
          currentMonth={currentMonth}
          totals={totals}
          days={dailySpend(own, month)}
        />
      </Band>
      <PageBody className="grid gap-x-16 gap-y-12 md:grid-cols-2">
        <Activity mode={empty && !current ? "visible" : "hidden"}>
          <div className="md:col-span-2">
            <p className="max-w-prose text-lg text-muted-foreground">
              Lembrou de algo de {formatMonthName(month)}? Escreva o dia na frase, como em “mercado 84,90{" "}
              {`15/${month.slice(5)}${month.slice(0, 4) === today.slice(0, 4) ? "" : `/${month.slice(2, 4)}`}`}”.
            </p>
            <Link to="/painel" className={buttonClass({ variant: "outline", className: "mt-5" })}>
              Voltar para {formatMonthName(currentMonth)}
            </Link>
          </div>
        </Activity>
        <Activity mode={spent ? "visible" : "hidden"}>
          <Pace month={month} today={today} />
        </Activity>
        <Activity mode={empty ? "hidden" : "visible"}>
          <SpendByTag spend={spend} month={month} />
        </Activity>
        <Activity mode={compare ? "visible" : "hidden"}>
          <Months months={known} />
        </Activity>
        <Activity mode={empty && !current ? "hidden" : "visible"}>
          <Budgets month={month} wide={halves % 2 === 0} />
        </Activity>
        <Activity mode={latest.length > 0 ? "visible" : "hidden"}>
          <Section
            title={current ? "Anotados por último" : "Últimos lançamentos"}
            className="md:col-span-2"
            aside={
              // A lista do mês corrente mistura meses, porque é pela hora em que se anotou; o link leva à mesma lista.
              <Link to="/lancamentos" search={current ? {} : { mes: month }} className={more}>
                {current ? "Ver todos" : `Ver todos de ${formatMonthName(month)}`}
              </Link>
            }>
            <ul className="-mx-3">
              {latest.slice(0, 6).map((item) => (
                <li
                  key={item.id}
                  className={cn("relative", ROW_LINE, "transition-opacity duration-200 starting:opacity-0")}>
                  <TransactionRow item={item} tags={tags} showDay />
                </li>
              ))}
            </ul>
          </Section>
        </Activity>
      </PageBody>
    </>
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
        <PaceChart
          current={current}
          previous={before === 0 ? [] : previous}
          month={month}
          previousMonth={previousMonth}
        />
      </Suspense>
      <ul className="mt-2 flex gap-5 text-sm text-muted-foreground">
        <li className="flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-5 bg-primary" />
          {formatMonthName(month)}
        </li>
        <Activity mode={before === 0 ? "hidden" : "visible"}>
          <li className="flex items-center gap-2">
            <span aria-hidden className="w-5 border-t-2 border-dotted border-muted-foreground" />
            {name}
          </li>
        </Activity>
      </ul>
    </Section>
  );
}

function SpendByTag({ spend, month }: { spend: readonly TagSpend[]; month: string }) {
  const total = spend.reduce((sum, item) => sum + item.cents, 0);
  const shown = spend.slice(0, 6);
  const rest = spend.slice(6).reduce((sum, item) => sum + item.cents, 0);
  return (
    <Section title="Para onde foi">
      <Activity mode={total === 0 ? "visible" : "hidden"}>
        <p className="text-muted-foreground">Nenhum gasto em {formatMonthInline(month)}.</p>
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
              <Bar share={cents / total} color={tag ? colorVar(tag.color) : "var(--input)"} />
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

function Months({ months }: { months: ReturnType<typeof monthlyTotals> }) {
  return (
    <Section title={`Últimos ${months.length} meses`}>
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

function Budgets({ month, wide }: { month: string; wide: boolean }) {
  const budgets = useBudgets();
  const transactions = useTransactions();
  const today = useToday();
  const past = month < monthOf(today);
  const active = budgets
    .map((budget) => ({ budget, status: budgetStatus(budget, transactions, today, month) }))
    // Num mês que passou, vale o que se renova todo mês e o que terminou nele.
    .filter(({ status }) => (past ? monthOf(status.end) === month : status.start <= today && today <= status.end))
    .toSorted((a, b) => b.status.used - a.status.used);
  return (
    <Activity mode={past && active.length === 0 ? "hidden" : "visible"}>
      <Section
        title={past ? `Orçamentos em ${formatMonthName(month)}` : "Orçamentos"}
        className={wide ? "md:col-span-2" : ""}
        aside={
          <Activity mode={active.length === 0 ? "hidden" : "visible"}>
            <Link to="/orcamentos" className={more}>
              Ver todos
            </Link>
          </Activity>
        }>
        <Activity mode={active.length === 0 ? "visible" : "hidden"}>
          <div>
            <p className="mb-5 max-w-[46ch] text-muted-foreground">
              Defina quanto quer gastar por mês, no total ou num rótulo, e acompanhe aqui quanto ainda dá por dia.
            </p>
            <Link to="/orcamentos" className={buttonClass({ variant: "outline" })}>
              Criar um orçamento
            </Link>
          </div>
        </Activity>
        <ul className={cn("grid gap-6", wide && "md:grid-cols-2 md:gap-x-12")}>
          {active.slice(0, 4).map(({ budget, status }) => (
            <li key={budget.id}>
              <BudgetMeter budget={budget} status={status} />
            </li>
          ))}
        </ul>
      </Section>
    </Activity>
  );
}
