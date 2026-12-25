import { cn } from "cn";

import { Item } from "../components/ui/item";
import { useToday } from "../data/hooks";
import { formatDayNear } from "../domain/dates";
import { formatMoney } from "../domain/money";
import type { Tag, Transaction } from "../domain/types";
import { TagName } from "../ui/tag-mark";
import { editTransaction } from "./stores";

/** O traço entre as linhas, da largura do texto e não do realce. */
export const ROW_LINE = "after:absolute after:inset-x-3 after:bottom-0 after:h-px after:bg-border/60";

/** Uma linha do livro. A linha inteira abre a edição. */
export function TransactionRow({
  item,
  tags,
  showDay,
}: {
  item: Transaction;
  tags: readonly Tag[];
  showDay?: boolean;
}) {
  const today = useToday();
  const own = tags.filter((tag) => item.tagIds.includes(tag.id));
  const income = item.kind === "income";
  const { id, title, notes, kind, amountCents, date, tagIds } = item;
  return (
    <Item
      className="grid grid-cols-[minmax(0,1fr)_auto] content-center gap-x-4 gap-y-0 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_9rem]"
      onClick={() => editTransaction(id, { title, notes, kind, amountCents, date, tagIds: [...tagIds], newTags: [] })}>
      <span className="min-w-0 truncate font-medium">{title}</span>
      <span className="col-start-1 flex min-w-0 flex-wrap gap-x-3 text-sm text-muted-foreground empty:hidden md:col-start-2 md:row-start-1">
        {showDay ? <span>{formatDayNear(date, today)}</span> : undefined}
        {own.map((tag) => (
          <TagName key={tag.id} tag={tag} />
        ))}
      </span>
      <span
        className={cn(
          "col-start-2 row-span-2 row-start-1 text-right font-semibold valores md:col-start-3 md:row-span-1",
          income && "text-entrada"
        )}>
        <span className="sr-only">{income ? "Entrada de " : "Gasto de "}</span>
        {income ? "+" : "-"}
        {formatMoney(amountCents)}
      </span>
    </Item>
  );
}
