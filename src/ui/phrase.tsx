import { cn } from "cn";

import { colorVar } from "../domain/colors";
import type { Part, QuickEntry } from "../domain/quick-entry";
import type { Tag } from "../domain/types";

const colorOf = (part: Part, income: boolean, tags: readonly Tag[]) => {
  if (part.type === "amount") return income ? "var(--entrada-marca)" : "var(--primary)";
  if (part.type === "date") return "var(--dia)";
  return colorVar(tags.find((tag) => tag.id === part.tagId)?.color ?? "lobo");
};

/** A frase com o que foi reconhecido em destaque. As letras ocupam o mesmo lugar que ocupariam sem ele. */
export function Phrase({
  text,
  entry,
  tags,
  className,
}: {
  text: string;
  entry: QuickEntry;
  tags: readonly Tag[];
  className?: string;
}) {
  const pieces = entry.parts.map((part, index) => ({
    part,
    before: text.slice(entry.parts[index - 1]?.end ?? 0, part.start),
    // A chave é a ordem dentro do tipo: a animação roda quando algo é reconhecido, e não a cada letra dele.
    key: `${part.type}${entry.parts.slice(0, index).filter(({ type }) => type === part.type).length}`,
  }));
  return (
    <span className={cn("break-words whitespace-pre-wrap", className)}>
      {pieces.map(({ part, before, key }) => (
        <span key={key}>
          {before}
          <span
            className="trecho"
            data-type={part.type}
            style={{ "--cor": colorOf(part, entry.kind === "income", tags) } as React.CSSProperties}>
            {text.slice(part.start, part.end)}
          </span>
        </span>
      ))}
      {text.slice(entry.parts.at(-1)?.end ?? 0)}
      {/* Segura a altura da linha quando a frase está vazia. */}
      {"\u200B"}
    </span>
  );
}
