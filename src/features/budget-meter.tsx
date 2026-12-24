import { IconAlertTriangle } from "@tabler/icons-react";
import { cn } from "cn";
import { Activity } from "react";

import type { BudgetStatus } from "../domain/budgets";
import { formatDayShort } from "../domain/dates";
import { formatMoney, formatMoneyRound } from "../domain/money";
import type { Budget } from "../domain/types";

function message({ state, leftCents, perDayCents, end }: BudgetStatus) {
  if (state === "over") return `Passou ${formatMoney(-leftCents)} do limite`;
  if (state === "ended") return `Terminou em ${formatDayShort(end)} com ${formatMoney(leftCents)} de sobra`;
  if (leftCents === 0) return "Chegou exatamente no limite";
  return `Dá ${formatMoneyRound(perDayCents)} por dia até ${formatDayShort(end)}`;
}

/** Quanto do limite já foi, com uma marca de onde o período está hoje. */
export function BudgetMeter({ budget, status }: { budget: Budget; status: BudgetStatus }) {
  const { used, elapsed, spentCents, state } = status;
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
        className="relative mt-2 h-2.5 rounded-sm bg-muted">
        <span
          className={cn("absolute inset-y-0 left-0 rounded-sm", state === "over" ? "bg-destructive" : "bg-primary")}
          style={{ width: `${Math.min(100, used * 100)}%` }}
        />
        <Activity mode={state === "ended" ? "hidden" : "visible"}>
          <span
            title="Hoje"
            className="absolute -inset-y-1 w-0.5 bg-foreground"
            style={{ left: `calc(${elapsed * 100}% - 2px)` }}
          />
        </Activity>
      </div>
      <p
        className={cn(
          "mt-2 flex items-center gap-1.5 text-sm",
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
