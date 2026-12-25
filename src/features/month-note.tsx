import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";
import { Activity } from "react";

import { buttonClass } from "../components/ui/button";
import { addMonths, formatMonth, formatMonthName } from "../domain/dates";
import { formatMoney } from "../domain/money";
import type { Totals } from "../domain/summary";
import { MoneyFigure } from "../ui/money-figure";
import { Texture } from "../ui/texture";

/** O mês numa olhada: quanto sobra e em que dias o dinheiro saiu. */
export function MonthNote({
  month,
  currentMonth,
  totals,
  days,
}: {
  month: string;
  currentMonth: string;
  totals: Totals;
  days: readonly number[];
}) {
  const { incomeCents, expenseCents } = totals;
  const left = incomeCents - expenseCents;
  const arrow = buttonClass({ variant: "faixa", size: "icon", className: "border-transparent" });
  // Sem nenhuma entrada, "faltou" seria um alarme falso: a pessoa só não anotou o que recebeu.
  const onlySpending = incomeCents === 0;
  return (
    <section
      aria-label={formatMonth(month)}
      className="relative isolate grid gap-8 overflow-hidden rounded-lg bg-faixa p-5 text-faixa-texto md:grid-cols-[1.1fr_1fr] md:gap-12 md:p-8">
      <Texture className="opacity-10" />
      <div className="grid content-between gap-6">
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
            className={arrow}>
            <IconChevronRight aria-hidden className="size-5" />
          </Link>
        </div>
        <div>
          <p className="text-faixa-texto/80">
            {onlySpending ? "Você gastou" : left < 0 ? "Faltou" : month === currentMonth ? "Sobra até agora" : "Sobrou"}
          </p>
          <MoneyFigure
            cents={onlySpending ? expenseCents : Math.abs(left)}
            className="mt-1 block text-[clamp(2.4rem,9vw,4rem)] leading-none"
          />
        </div>
        <dl className="flex flex-wrap gap-x-10 gap-y-2">
          <div>
            <dt className="text-sm text-faixa-texto/80">Entrou</dt>
            <dd className="text-lg font-semibold valores">{formatMoney(incomeCents)}</dd>
          </div>
          <Activity mode={onlySpending ? "hidden" : "visible"}>
            <div>
              <dt className="text-sm text-faixa-texto/80">Saiu</dt>
              <dd className="text-lg font-semibold valores">{formatMoney(expenseCents)}</dd>
            </div>
          </Activity>
        </dl>
      </div>
      <Days days={days} month={month} />
    </section>
  );
}

/** Uma barra por dia do mês. O dia que mais pesou vem dito por escrito. */
function Days({ days, month }: { days: readonly number[]; month: string }) {
  const most = Math.max(...days);
  const top = days.indexOf(most) + 1;
  const name = formatMonthName(month);
  return (
    <figure className="flex min-w-0 flex-col justify-end gap-2">
      <figcaption className="text-sm text-faixa-texto/80">
        {most === 0 ? `Nenhum gasto em ${name}` : `O dia mais caro foi ${top} de ${name}, com ${formatMoney(most)}`}
      </figcaption>
      <div aria-hidden className="flex h-32 items-end gap-[3px] md:h-44">
        {days.map((cents, index) => (
          <span
            // Os dias do mês não mudam de lugar.
            // oxlint-disable-next-line react/no-array-index-key
            key={index}
            title={`Dia ${index + 1}: ${formatMoney(cents)}`}
            className="flex h-full flex-1 items-end">
            <span
              className={
                cents === 0
                  ? "h-[3px] w-full rounded-full bg-faixa-texto/25"
                  : "w-full origin-bottom [animation:crescer_500ms_var(--suave)_both] rounded-full bg-faixa-texto/65 data-top:bg-moeda"
              }
              data-top={cents > 0 && index + 1 === top ? "" : undefined}
              style={
                cents === 0
                  ? undefined
                  : { height: `max(5px, ${(cents / most) * 100}%)`, animationDelay: `${index * 12}ms` }
              }
            />
          </span>
        ))}
      </div>
      <div aria-hidden className="flex justify-between text-xs text-faixa-texto/80 valores">
        <span>1</span>
        <span>{days.length}</span>
      </div>
    </figure>
  );
}
