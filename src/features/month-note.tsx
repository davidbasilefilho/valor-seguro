import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { Activity } from "react";

import { buttonClass } from "../components/ui/button";
import { addMonths, formatMonth, formatMonthName } from "../domain/dates";
import { formatMoney } from "../domain/money";
import { sealOf } from "../domain/seal";
import type { TagSpend, Totals } from "../domain/summary";
import { MoneyFigure } from "../ui/money-figure";
import { Rosette } from "../ui/rosette";
import { Waves } from "../ui/waves";

/** O mês impresso como uma cédula: o que sobrou é o valor de face, e o selo sai dos gastos. */
export function MonthNote({
  month,
  currentMonth,
  totals,
  spend,
}: {
  month: string;
  currentMonth: string;
  totals: Totals;
  spend: readonly TagSpend[];
}) {
  const { incomeCents, expenseCents, count } = totals;
  const left = incomeCents - expenseCents;
  const arrow = buttonClass({ variant: "ghost", size: "icon", className: "hover:bg-foreground/10" });
  // Sem nenhuma entrada, "faltou" seria um alarme falso: a pessoa só não anotou o que recebeu.
  const onlySpending = incomeCents === 0;
  return (
    <section aria-label={formatMonth(month)} className="relative isolate overflow-hidden rounded-lg border bg-cedula">
      <Waves className="absolute inset-0 -z-10 size-full opacity-25" />
      <Rosette
        {...sealOf(spend, count)}
        className="absolute top-1/2 -right-24 -z-10 w-72 -translate-y-1/2 opacity-45 sm:right-6 sm:w-68 sm:opacity-100 md:right-10 md:w-76"
      />
      <div className="flex min-h-72 flex-col p-5 sm:max-w-[62%] md:min-h-80 md:p-8">
        <div className="-ml-2.5 flex items-center gap-0.5">
          <Link
            to="/painel"
            search={{ mes: addMonths(month, -1) }}
            aria-label={`Ver ${formatMonth(addMonths(month, -1))}`}
            className={arrow}>
            <IconChevronLeft aria-hidden className="size-5" />
          </Link>
          <h1 className="min-w-44 text-center text-base titulo">{formatMonth(month)}</h1>
          <Link
            to="/painel"
            search={{ mes: addMonths(month, 1) >= currentMonth ? undefined : addMonths(month, 1) }}
            disabled={month >= currentMonth}
            aria-label="Ver o mês seguinte"
            className={`${arrow} aria-disabled:pointer-events-none aria-disabled:opacity-30`}>
            <IconChevronRight aria-hidden className="size-5" />
          </Link>
        </div>
        <div className="my-auto py-6">
          <p className="text-muted-foreground">
            {onlySpending ? "Saiu" : left < 0 ? "Faltou" : month === currentMonth ? "Sobra até agora" : "Sobrou"}
          </p>
          <MoneyFigure
            cents={onlySpending ? expenseCents : Math.abs(left)}
            className="mt-1 block text-[clamp(2.4rem,9vw,4.25rem)] leading-none"
          />
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-2">
          <div>
            <dt className="text-sm text-muted-foreground">Entrou</dt>
            <dd className="text-lg font-semibold text-entrada valores">{formatMoney(incomeCents)}</dd>
          </div>
          <Activity mode={onlySpending ? "hidden" : "visible"}>
            <div>
              <dt className="text-sm text-muted-foreground">Saiu</dt>
              <dd className="text-lg font-semibold valores">{formatMoney(expenseCents)}</dd>
            </div>
          </Activity>
          <div>
            <dt className="text-sm text-muted-foreground">Lançamentos em {formatMonthName(month)}</dt>
            <dd className="text-lg font-semibold valores">{count}</dd>
          </div>
        </dl>
      </div>
    </section>
  );
}
