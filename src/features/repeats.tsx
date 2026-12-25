import { IconRepeat } from "@tabler/icons-react";
import { useDeferredValue } from "react";

import { Button } from "../components/ui/button";
import { addTransaction } from "../data/actions";
import { useSpace, useToday, useTransactions } from "../data/hooks";
import { addDays } from "../domain/dates";
import { formatMoney } from "../domain/money";
import { frequentEntries } from "../domain/quick-entry";
import type { Transaction } from "../domain/types";

export const useRepeats = () => {
  const history = useTransactions();
  const today = useToday();
  return useDeferredValue(frequentEntries(history, addDays(today, -90)));
};

/** Os lançamentos de sempre: um toque lança de novo, com a data de hoje. */
export function Repeats({ items, onDone }: { items: readonly Transaction[]; onDone?: () => void }) {
  const space = useSpace();
  const today = useToday();
  return (
    <section aria-label="Lançar de novo hoje" className="flex min-w-0 items-center gap-2 overflow-x-auto p-1">
      <span className="flex shrink-0 items-center gap-1.5 text-sm text-muted-foreground">
        <IconRepeat aria-hidden className="size-4" />
        De novo hoje
      </span>
      {items.map(({ id, title, notes, kind, amountCents, tagIds }) => (
        <Button
          key={id}
          variant="outline"
          size="sm"
          onClick={() => {
            addTransaction(space, { title, notes, kind, amountCents, tagIds: [...tagIds], date: today, newTags: [] });
            onDone?.();
          }}>
          {title} <span className="text-muted-foreground valores">{formatMoney(amountCents)}</span>
        </Button>
      ))}
    </section>
  );
}
