import { Item } from "../components/ui/item";
import { formatDayShort } from "../domain/dates";
import { formatMoney } from "../domain/money";
import type { Tag, Transaction } from "../domain/types";
import { TagName } from "../ui/tag-mark";
import { editTransaction } from "./stores";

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
  const own = tags.filter((tag) => item.tagIds.includes(tag.id));
  const income = item.kind === "income";
  const { id, title, notes, kind, amountCents, date, tagIds } = item;
  return (
    <Item
      onClick={() => editTransaction(id, { title, notes, kind, amountCents, date, tagIds: [...tagIds], newTags: [] })}>
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{title}</span>
        <span className="flex min-w-0 flex-wrap gap-x-3 text-sm text-muted-foreground empty:hidden">
          {showDay ? <span>{formatDayShort(date)}</span> : undefined}
          {own.map((tag) => (
            <TagName key={tag.id} tag={tag} />
          ))}
        </span>
      </span>
      <span className={income ? "font-semibold text-entrada valores" : "font-semibold valores"}>
        <span className="sr-only">{income ? "Entrada de " : "Gasto de "}</span>
        {income ? "+" : ""}
        {formatMoney(amountCents)}
      </span>
    </Item>
  );
}
