import { cn } from "cn";

import { COMMON_TAGS } from "../domain/common-tags";
import { addDays, formatDayNear } from "../domain/dates";
import { formatMoney } from "../domain/money";
import type { Budget, Tag, Transaction } from "../domain/types";
import { TagName } from "../ui/tag-mark";

/** Os rótulos mais comuns, para a demonstração entender `#mercado`. */
export const SAMPLE_TAGS: readonly Tag[] = COMMON_TAGS.map((tag) => ({ ...tag, id: tag.name }));

/** O mês de exemplo: o que foi, quanto, há quantos dias e o rótulo. */
const MONTH: readonly (readonly [string, number, number, string, "income"?])[] = [
  ["Salário", 320000, 1, "Salário", "income"],
  ["Almoço com a Bia", 4850, 2, "Restaurantes"],
  ["Farmácia", 3790, 3, "Saúde"],
  ["Recarga do bilhete", 5000, 5, "Transporte"],
  ["Conta de luz", 16840, 6, "Casa"],
  ["Cinema", 6200, 7, "Lazer"],
  ["Compra do mês", 41260, 8, "Mercado"],
];

export const sampleMonth = (day: string): Transaction[] =>
  MONTH.map(([title, amountCents, ago, tag, kind]) => ({
    id: title,
    title,
    amountCents,
    kind: kind ?? "expense",
    notes: "",
    date: addDays(day, -ago),
    tagIds: [tag],
    createdAt: 0,
  }));

/** Um limite inventado. O período começa no primeiro gasto, para a conta por dia fazer sentido em qualquer dia do mês. */
export const sampleBudget = (
  day: string,
  start: string,
  name: string,
  limitCents: number,
  tagIds: string[]
): Budget => ({
  id: name,
  name,
  limitCents,
  tagIds,
  range: { start, end: addDays(day, 18) },
  createdAt: 0,
});

/** Uma linha do livro só para ver. */
export function SampleRow({
  item,
  tags = SAMPLE_TAGS,
  day,
  className,
  missing,
}: {
  item: Transaction;
  tags?: readonly Tag[];
  day: string;
  className?: string;
  /** Por que ainda não há um valor. */
  missing?: string;
}) {
  const income = item.kind === "income";
  return (
    <li className={cn("flex min-h-14 items-center justify-between gap-4 border-b border-border/60 py-2", className)}>
      <div className="min-w-0">
        <p className="truncate font-medium">{item.title}</p>
        <p className="flex min-w-0 flex-wrap items-center gap-x-3 text-sm text-muted-foreground">
          {formatDayNear(item.date, day)}
          {tags
            .filter((tag) => item.tagIds.includes(tag.id))
            .map((tag) => (
              <TagName key={tag.id} tag={tag} />
            ))}
        </p>
      </div>
      <p className={cn("shrink-0 font-semibold valores", income && "text-entrada", missing && "font-normal")}>
        {missing ? missing : `${income ? "+" : "-"}${formatMoney(item.amountCents)}`}
      </p>
    </li>
  );
}
