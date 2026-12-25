import { IconAlertTriangle } from "@tabler/icons-react";
import { cn } from "cn";
import { Activity } from "react";

import type { BudgetStatus } from "../domain/budgets";
import { formatDayShort } from "../domain/dates";
import { formatMoney, formatMoneyRound } from "../domain/money";
import type { Budget } from "../domain/types";
import { Bar } from "../ui/bar";

function message({ state, leftCents, perDayCents, end }: BudgetStatus) {
  if (state === "over") return `Passou ${formatMoney(-leftCents)} do limite`;
  if (state === "ended") return `Terminou em ${formatDayShort(end)} com ${formatMoney(leftCents)} de sobra`;
  if (leftCents === 0) return "Chegou exatamente no limite";
  return `Dá ${formatMoneyRound(perDayCents)} por dia até ${formatDayShort(end)}`;
}

/** Quanto do limite já foi, com uma marca que se lê: hoje, ou o limite que ficou para trás. */
export function BudgetMeter({ budget, status }: { budget: Budget; status: BudgetStatus }) {
  const { used, elapsed, spentCents, state } = status;
  const over = state === "over";
  // Passado o limite, a barra é o gasto inteiro e a marca mostra onde o limite ficou.
  const mark = (over ? budget.limitCents / spentCents : elapsed) * 100;
  const alert = state === "over" || state === "fast";
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <span className="truncate font-medium">{budget.name}</span>
        <span className="shrink-0 valores">
          <span className="font-semibold">{formatMoney(spentCents)}</span>
          <span className="text-muted-foreground"> de {formatMoneyRound(budget.limitCents)}</span>
        </span>
      </div>
      {/* `<meter>` não aceita a marca de hoje por cima da barra. */}
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role
        role="meter"
        aria-label={`Gasto de ${budget.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.min(100, Math.round(used * 100))}
        aria-valuetext={`${Math.round(used * 100)}% do limite`}
        className="relative mt-2 mb-7 h-2.5">
        <Bar share={used} color={over ? "var(--destructive)" : "var(--primary)"} className="h-full" />
        <Activity mode={over ? "visible" : "hidden"}>
          {/* O que cabia no limite; o vermelho que sobra é o quanto passou. */}
          <span
            className="absolute inset-y-0 left-0 rounded-l-full bg-primary"
            style={{ width: `${(budget.limitCents / spentCents) * 100}%` }}
          />
        </Activity>
        <Activity mode={state === "ended" ? "hidden" : "visible"}>
          <span
            aria-hidden
            className="absolute -inset-y-1 w-0.5 bg-foreground"
            style={{ left: `calc(${mark}% - 1px)` }}
          />
          <span
            aria-hidden
            className="absolute top-full mt-1 text-xs text-muted-foreground"
            style={{ left: `${mark}%`, transform: `translateX(-${mark}%)` }}>
            {over ? "limite" : "hoje"}
          </span>
        </Activity>
      </div>
      <p
        className={cn(
          "flex items-center gap-1.5 text-sm",
          state === "over" ? "font-medium text-destructive" : "text-muted-foreground"
        )}>
        <Activity mode={alert ? "visible" : "hidden"}>
          <IconAlertTriangle aria-hidden className="size-4 shrink-0" />
        </Activity>
        {state === "fast" ? `Indo mais rápido que o período. ${message(status)}` : message(status)}
      </p>
    </div>
  );
}
