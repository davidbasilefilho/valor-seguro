import { cn } from "cn";

import { Item } from "../components/ui/item";
import { formatDay } from "../domain/dates";
import { AMOUNT_PROBLEMS, formatMoney } from "../domain/money";
import type { QuickEntry } from "../domain/quick-entry";
import { commonTag } from "../domain/tag-words";
import type { Tag } from "../domain/types";
import { TagDot, TagName } from "./tag-mark";

export type EntryPart = "title" | "amount" | "date" | "tags";

/** Por que a frase ainda não tem valor, em poucas palavras. */
export const amountMissing = ({ amountProblem }: Pick<QuickEntry, "amountProblem">) =>
  amountProblem ? AMOUNT_PROBLEMS[amountProblem].short : "Falta o valor";

/** O que a frase virou, cada parte com o seu nome. Com `onEdit`, tocar numa parte abre o formulário nela. */
export function EntryParts({
  entry,
  tags,
  onEdit,
  className,
}: {
  entry: QuickEntry;
  tags: readonly Tag[];
  onEdit?: (part: EntryPart) => void;
  className?: string;
}) {
  const own = tags.filter((tag) => entry.tagIds.includes(tag.id));
  const none = (text: string) => <span className="font-normal text-muted-foreground">{text}</span>;
  const parts: readonly { part: EntryPart; label: string; value: React.ReactNode }[] = [
    { part: "title", label: "O que foi", value: entry.title || none("Sem nome") },
    {
      part: "amount",
      label: entry.kind === "income" ? "Você recebeu" : "Você gastou",
      value: entry.amountCents === null ? none(amountMissing(entry)) : formatMoney(entry.amountCents),
    },
    { part: "date", label: "Dia", value: formatDay(entry.date) },
    {
      part: "tags",
      label: "Rótulo",
      value:
        own.length + entry.newTags.length === 0 ? (
          none("Nenhum")
        ) : (
          <span className="flex gap-3">
            {own.map((tag) => (
              <TagName key={tag.id} tag={tag} />
            ))}
            {entry.newTags.map((name) => (
              <span key={name} className="inline-flex items-center gap-1.5">
                <TagDot color={commonTag(name)?.color ?? "lobo"} />
                {name}
              </span>
            ))}
          </span>
        ),
    },
  ];
  return (
    <ul className={cn("grid grid-cols-2 gap-y-2 md:grid-cols-4", className)}>
      {parts.map(({ part, label, value }) => {
        const content = (
          <>
            <span className="text-sm text-muted-foreground">{label}</span>
            <span className="line-clamp-2 max-w-full font-semibold break-words valores in-[button]:underline in-[button]:decoration-muted-foreground in-[button]:decoration-dotted in-[button]:underline-offset-4">
              {value}
            </span>
          </>
        );
        const cell = "flex min-h-12 min-w-0 flex-col items-start justify-center gap-0 px-3 py-1";
        return (
          <li key={part} className="min-w-0 border-l">
            {onEdit ? (
              <Item className={cn(cell, "rounded-l-none")} onClick={() => onEdit(part)}>
                {content}
              </Item>
            ) : (
              <div className={cell}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
