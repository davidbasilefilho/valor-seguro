import { cn } from "cn";
import { useRef } from "react";

import { moneyInPlace, type QuickEntry } from "../../domain/quick-entry";
import type { Tag } from "../../domain/types";
import { Phrase } from "../../ui/phrase";
import { Label } from "./label";

const letters =
  "col-start-1 row-start-1 p-0 text-xl leading-8 break-words whitespace-pre-wrap md:text-2xl md:leading-9";

/**
 * O campo onde se anota numa frase. O que é digitado fica transparente por cima da mesma frase já formatada, então
 * cursor, seleção, colar e teclado de acentos são os do navegador.
 */
export function EntryField({
  id,
  label,
  text,
  entry,
  tags,
  onText,
  placeholder,
  example,
  invalid,
  describedBy,
  className,
  children,
}: {
  id: string;
  label: string;
  text: string;
  entry: QuickEntry;
  tags: readonly Tag[];
  onText: (text: string) => void;
  placeholder?: string;
  /** Uma frase de amostra, já formatada, que fica no lugar enquanto não há nada escrito. */
  example?: string;
  invalid?: boolean;
  describedBy?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  // O espaço é digitado antes de a frase nova chegar aqui: a troca espera a leitura dela.
  const latest = useRef(entry);
  const formatMoney = () => {
    const input = field.current;
    if (!input || input.selectionStart !== input.value.length) return;
    const money = moneyInPlace(input.value, latest.current);
    if (!money) return;
    input.setSelectionRange(money.start, money.end);
    // Obsoleto no papel, mas é o único jeito de a troca entrar no desfazer do navegador.
    // oxlint-disable-next-line typescript/no-deprecated
    document.execCommand("insertText", false, money.text);
    input.setSelectionRange(input.value.length, input.value.length);
  };
  return (
    <div
      className={cn(
        "group/campo rounded-lg border-2 border-input bg-card px-4 py-2 text-foreground transition-[border-color] duration-150 focus-within:border-primary",
        className,
        invalid && "border-destructive focus-within:border-destructive"
      )}>
      <Label htmlFor={id} className="text-sm font-normal text-muted-foreground">
        {label}
      </Label>
      {/* O botão fica na linha em que se escreve, e não no meio do campo inteiro. */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <div className="grid min-w-0 flex-1">
          <span
            aria-hidden
            className={cn(
              letters,
              "pointer-events-none transition-opacity duration-150 select-none forced-colors:invisible",
              !text && "group-focus-within/campo:opacity-60"
            )}>
            <Phrase text={text || (example ?? "")} entry={entry} tags={tags} />
          </span>
          <textarea
            ref={(element) => {
              field.current = element;
              latest.current = entry;
            }}
            id={id}
            rows={1}
            value={text}
            maxLength={200}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            enterKeyHint="done"
            placeholder={example ?? placeholder}
            aria-invalid={invalid}
            aria-describedby={describedBy}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
            onChange={(event) => {
              const { inputType, data } = event.nativeEvent as InputEvent;
              // Há teclados de celular que só avisam do Enter pela quebra de linha.
              if (inputType === "insertLineBreak") return event.currentTarget.form?.requestSubmit();
              onText(event.target.value.replace(/\s*\n\s*/g, " "));
              if (inputType === "insertText" && data === " ") setTimeout(formatMoney);
            }}
            className={cn(
              letters,
              "size-full resize-none overflow-hidden border-0 bg-transparent text-transparent caret-primary outline-none placeholder:text-muted-foreground forced-colors:text-[CanvasText]",
              example && "placeholder:text-transparent forced-colors:placeholder:text-[GrayText]"
            )}
          />
        </div>
        {children}
      </div>
    </div>
  );
}
