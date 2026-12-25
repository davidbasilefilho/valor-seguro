import { IconCornerDownLeft } from "@tabler/icons-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useSelector } from "@tanstack/react-store";
import { Activity, useDeferredValue, useState } from "react";

import { Button } from "../components/ui/button";
import { addTransaction } from "../data/actions";
import { useSpace, useTags, useToday, useTransactions } from "../data/hooks";
import { addDays } from "../domain/dates";
import { frequentEntries, parseQuickEntry, tagCompletions } from "../domain/quick-entry";
import type { Kind } from "../domain/types";
import { TagDot } from "../ui/tag-mark";
import { draftOf } from "./draft";
import { EntryPreview } from "./entry-preview";
import { editTransaction, quickText } from "./stores";

const INPUT_ID = "lancar";

export function focusQuickEntry() {
  const input = document.getElementById(INPUT_ID);
  input?.focus();
  input?.scrollIntoView({ block: "nearest" });
}

const chip =
  "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-md border bg-card px-3 text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50";

export function QuickEntryBar() {
  const space = useSpace();
  const tags = useTags();
  const history = useTransactions();
  const today = useToday();
  const text = useSelector(quickText, (state) => state);
  const [kind, setKind] = useState<Kind | null>(null);
  const [missing, setMissing] = useState(false);
  const [focused, setFocused] = useState(false);
  useHotkey("N", focusQuickEntry);

  const setText = (next: string) => {
    quickText.setState(() => next);
    setMissing(false);
  };
  const parsed = parseQuickEntry(text, { today, tags, history });
  const entry = { ...parsed, kind: kind ?? parsed.kind };
  const completions = tagCompletions(text, tags);
  const frequent = useDeferredValue(frequentEntries(history, addDays(today, -90)));
  const writing = text.trim() !== "";

  const open = writing || missing || (focused && frequent.length > 0);

  const fill = (next: string) => {
    setText(next);
    focusQuickEntry();
  };
  const clear = () => {
    setText("");
    setKind(null);
  };
  const submit = () => {
    if (entry.amountCents === null) {
      setMissing(true);
      focusQuickEntry();
      return;
    }
    addTransaction(space, draftOf(entry, tags));
    clear();
  };

  return (
    // Escuta o foco dos campos de dentro para abrir e fechar as sugestões.
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions
    <form
      aria-label="Lançar"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      className="sticky top-0 z-20 mx-auto max-w-5xl bg-background px-4 py-2 md:px-6">
      <div className="flex items-center rounded-md border-2 border-foreground bg-card transition-shadow focus-within:shadow-[inset_0_-4px_0_var(--realce)]">
        <label htmlFor={INPUT_ID} className="sr-only">
          Lançar numa frase: o que foi, o valor e, se quiser, o dia e um rótulo com #
        </label>
        <input
          id={INPUT_ID}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="mercado 84,90 ontem #casa"
          autoComplete="off"
          autoCapitalize="none"
          enterKeyHint="done"
          maxLength={200}
          aria-invalid={missing}
          aria-describedby="lancar-ajuda"
          className="h-13 min-w-0 flex-1 bg-transparent pl-4 text-lg outline-none placeholder:text-muted-foreground"
        />
        <Activity mode={writing ? "hidden" : "visible"}>
          <kbd className="mr-4 hidden rounded-sm border px-1.5 py-0.5 font-sans text-xs text-muted-foreground md:block">
            N
          </kbd>
        </Activity>
        <Activity mode={writing ? "visible" : "hidden"}>
          <Button type="submit" className="mr-1.5 px-4">
            Lançar
            <IconCornerDownLeft aria-hidden className="hidden md:block" />
          </Button>
        </Activity>
      </div>
      {/* Por cima da página: escrever não empurra o que está embaixo. */}
      <div
        className={
          open
            ? "absolute inset-x-0 top-full border-b bg-background px-4 pb-3 shadow-[0_12px_16px_-12px_oklch(0.2_0.03_220/0.35)] md:rounded-b-lg md:border-x md:px-6"
            : undefined
        }>
        <div id="lancar-ajuda" aria-live="polite">
          <Activity mode={writing ? "visible" : "hidden"}>
            <div className="flex items-center gap-3 px-1 pt-2.5">
              <EntryPreview
                entry={entry}
                tags={tags}
                onFlip={() => setKind(entry.kind === "income" ? "expense" : "income")}
              />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  editTransaction(null, draftOf(entry, tags));
                  clear();
                }}>
                Mais detalhes
              </Button>
            </div>
          </Activity>
          <Activity mode={missing ? "visible" : "hidden"}>
            <p className="px-1 pt-2 text-sm font-medium text-destructive">
              Falta o valor. Escreva como em “padaria 12,50”.
            </p>
          </Activity>
        </div>
        <Activity mode={completions.length > 0 ? "visible" : "hidden"}>
          <div className="flex gap-2 overflow-x-auto px-1 pt-2.5 pb-1">
            {completions.map(({ tag, text: next }) => (
              <button key={tag.id} type="button" className={chip} onClick={() => fill(next)}>
                <TagDot color={tag.color} />
                {tag.name}
              </button>
            ))}
          </div>
        </Activity>
        <Activity mode={focused && !writing && frequent.length > 0 ? "visible" : "hidden"}>
          <div className="flex items-center gap-2 overflow-x-auto px-1 pt-2.5 pb-1">
            <span className="shrink-0 text-sm text-muted-foreground">Repetir:</span>
            {frequent.map((example) => (
              <button key={example} type="button" className={chip} onClick={() => fill(example)}>
                {example}
              </button>
            ))}
          </div>
        </Activity>
      </div>
    </form>
  );
}
