import { barY, defineChart, group, lineY } from "@tanstack/charts";
import { crosshair } from "@tanstack/charts/crosshair";
import { Chart } from "@tanstack/charts/react";
import { scaleBand } from "@tanstack/charts/scales/band";
import { scaleLinear } from "@tanstack/charts/scales/linear";
import { tooltip } from "@tanstack/charts/tooltip";

import { formatMonth, formatMonthInline, formatMonthName, formatMonthShort } from "../domain/dates";
import { formatCompact, formatMoney } from "../domain/money";

const HEIGHT = 220;
const money = (value: number) => formatCompact(value);

type DayPoint = { day: number; cents: number; month: string };

/** Gasto acumulado: o mês cheio em tinta, o anterior tracejado para comparar. */
export function PaceChart({
  current,
  previous,
  month,
  previousMonth,
}: {
  current: readonly { day: number; cents: number }[];
  previous: readonly { day: number; cents: number }[];
  month: string;
  previousMonth: string;
}) {
  const rows = (items: typeof current, of: string): DayPoint[] => items.map((item) => ({ ...item, month: of }));
  const definition = defineChart({
    marks: [
      lineY(rows(previous, previousMonth), {
        id: "anterior",
        x: "day",
        y: "cents",
        z: "month",
        stroke: "var(--muted-foreground)",
        strokeWidth: 1.75,
        strokeDasharray: "2 5",
      }),
      lineY(rows(current, month), {
        id: "atual",
        x: "day",
        y: "cents",
        z: "month",
        stroke: "var(--primary)",
        strokeWidth: 2.5,
      }),
      crosshair({ y: false }),
    ],
    scales: {
      // Uma escala pronta guarda o mês inteiro; uma função seria ajustada só aos dias que já têm dados.
      x: { scale: scaleLinear().domain([1, 31]), axis: { ticks: { values: [1, 10, 20, 31], size: 0 } } },
      y: {
        scale: scaleLinear,
        nice: 3,
        grid: true,
        axis: { line: false, ticks: { count: 3, size: 0, format: money } },
      },
    },
    focus: "group-x",
    maxFocusDistance: Number.POSITIVE_INFINITY,
    tooltip: {
      use: tooltip,
      className: "dica",
      formatGroup: (points) =>
        [
          `Até o dia ${points[0]?.datum.day}`,
          ...points.map(({ datum }) => `${formatMonthName(datum.month)}: ${formatMoney(datum.cents)}`),
        ].join("\n"),
    },
  });
  return (
    <Chart
      className="grafico"
      definition={definition}
      height={HEIGHT}
      ariaLabel={`Gasto acumulado por dia em ${formatMonthInline(month)}, comparado com ${formatMonthName(previousMonth)}`}
    />
  );
}

type Bar = { month: string; kind: "Entrou" | "Saiu"; cents: number };

export function MonthsChart({
  months,
}: {
  months: readonly { month: string; incomeCents: number; expenseCents: number }[];
}) {
  const rows: Bar[] = months.flatMap(({ month, incomeCents, expenseCents }) => [
    { month, kind: "Entrou", cents: incomeCents },
    { month, kind: "Saiu", cents: expenseCents },
  ]);
  const definition = defineChart({
    marks: [
      barY(rows, {
        x: "month",
        y: "cents",
        color: "kind",
        fill: ({ kind }) => (kind === "Entrou" ? "var(--entrada-marca)" : "var(--saida-marca)"),
        layout: group({ padding: 0.12 }),
        maxThickness: 22,
        radius: { end: 3 },
      }),
    ],
    scales: {
      x: {
        scale: () => scaleBand().padding(0.28),
        axis: { ticks: { size: 0, format: (month: string) => formatMonthShort(month) } },
      },
      y: {
        scale: scaleLinear,
        nice: 3,
        grid: true,
        axis: { line: false, ticks: { count: 3, size: 0, format: money } },
      },
    },
    focus: "group-x",
    maxFocusDistance: Number.POSITIVE_INFINITY,
    tooltip: {
      use: tooltip,
      className: "dica",
      formatGroup: (points) =>
        [
          formatMonth(points[0]!.datum.month),
          ...points.map(({ datum }) => `${datum.kind}: ${formatMoney(datum.cents)}`),
        ].join("\n"),
    },
  });
  return <Chart className="grafico" definition={definition} height={HEIGHT} ariaLabel="Entradas e saídas por mês" />;
}
