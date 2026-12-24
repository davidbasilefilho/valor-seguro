import { IconArrowDownLeft, IconArrowUpRight } from "@tabler/icons-react";

import { formatDay } from "../domain/dates";
import { formatMoney } from "../domain/money";
import type { QuickEntry } from "../domain/quick-entry";
import type { Tag } from "../domain/types";
import { TagName } from "../ui/tag-mark";

/** O que a frase virou, para conferir antes de lançar. */
export function EntryPreview({ entry, tags, onFlip }: { entry: QuickEntry; tags: readonly Tag[]; onFlip: () => void }) {
  const income = entry.kind === "income";
  const Arrow = income ? IconArrowDownLeft : IconArrowUpRight;
  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
      <button
        type="button"
        onClick={onFlip}
        aria-label={income ? "Entrada. Trocar para saída" : "Saída. Trocar para entrada"}
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-input px-2 font-medium outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50">
        <Arrow aria-hidden className={income ? "size-4 text-entrada" : "size-4"} />
        {income ? "Entrada" : "Saída"}
      </button>
      <span className="font-semibold valores">
        {entry.amountCents === null ? (
          <span className="font-normal text-muted-foreground">falta o valor</span>
        ) : (
          formatMoney(entry.amountCents)
        )}
      </span>
      <span className="truncate">{entry.title || <span className="text-muted-foreground">sem título</span>}</span>
      <span className="text-muted-foreground">{formatDay(entry.date)}</span>
      {tags
        .filter((tag) => entry.tagIds.includes(tag.id))
        .map((tag) => (
          <TagName key={tag.id} tag={tag} />
        ))}
      {entry.newTags.map((name) => (
        <span key={name}>
          {name} <span className="text-muted-foreground">(rótulo novo)</span>
        </span>
      ))}
    </div>
  );
}
