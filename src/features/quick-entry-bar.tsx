import { IconCornerDownLeft, IconForms } from "@tabler/icons-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useSelector } from "@tanstack/react-store";
import { cn } from "cn";
import { Activity, useState } from "react";

import { Button } from "../components/ui/button";
import { EntryField } from "../components/ui/entry-field";
import { ToggleGroup } from "../components/ui/toggle-group";
import { addTransaction } from "../data/actions";
import { useSpace, useTags, useToday, useTransactions } from "../data/hooks";
import { parseQuickEntry, tagCompletions } from "../domain/quick-entry";
import type { Kind } from "../domain/types";
import { EntryParts, type EntryPart } from "../ui/entry-parts";
import { TagDot } from "../ui/tag-mark";
import { draftOf } from "./draft";
import { KINDS } from "./kinds";
import { Repeats, useRepeats } from "./repeats";
import { editTransaction, newTransaction, QUICK_ENTRY_ID, quickText } from "./stores";

export function focusQuickEntry() {
  const input = document.getElementById(QUICK_ENTRY_ID);
  input?.focus();
  input?.scrollIntoView({ block: "nearest" });
}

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
  useHotkey("Shift+N", () => newTransaction());

  const setText = (next: string) => {
    quickText.setState(() => next);
    setMissing(false);
  };
  const parsed = parseQuickEntry(text, { today, tags, history });
  const entry = { ...parsed, kind: kind ?? parsed.kind };
  const completions = tagCompletions(text, tags);
  const repeats = useRepeats().length > 0;
  const writing = text.trim() !== "";
  const open = writing || missing || (focused && repeats);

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
  const edit = (part: EntryPart) => {
    editTransaction(null, { ...draftOf(entry, tags), title: entry.title }, part);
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
      className="sticky top-0 z-20 mx-auto max-w-6xl bg-background px-4 py-2 [view-transition-name:barra] md:px-6">
      <EntryField
        id={QUICK_ENTRY_ID}
        label="Anote um gasto ou uma entrada"
        placeholder="ex.: almoço 32,50"
        text={text}
        entry={entry}
        tags={tags}
        onText={setText}
        invalid={missing}
        describedBy="lancar-ajuda">
        <Activity mode={writing ? "hidden" : "visible"}>
          <Button type="button" variant="outline" aria-label="Preencher campos" onClick={() => newTransaction()}>
            <IconForms aria-hidden className="size-5" />
            <span className="hidden sm:inline">Preencher campos</span>
          </Button>
        </Activity>
        <Activity mode={writing ? "visible" : "hidden"}>
          <Button type="submit">
            Lançar
            <IconCornerDownLeft aria-hidden className="hidden md:block" />
          </Button>
        </Activity>
      </EntryField>
      {/* Por cima da página: escrever não empurra o que está embaixo. */}
      <div
        className={cn(
          "absolute inset-x-0 top-full grid gap-3 rounded-b-lg border-x border-b bg-background px-4 pt-1 pb-4 shadow-[0_16px_20px_-16px_oklch(0.2_0.03_220/0.4)] transition-[opacity,translate] duration-200 ease-(--suave) md:px-6",
          open ? "" : "invisible -translate-y-1 opacity-0"
        )}>
        <Activity mode={completions.length > 0 ? "visible" : "hidden"}>
          <div className="flex gap-2 overflow-x-auto p-1">
            {completions.map(({ tag, text: next }) => (
              <Button
                key={tag.id}
                variant="outline"
                size="sm"
                onClick={() => {
                  setText(next);
                  focusQuickEntry();
                }}>
                <TagDot color={tag.color} />
                {tag.name}
              </Button>
            ))}
          </div>
        </Activity>
        <div id="lancar-ajuda" aria-live="polite" className="empty:hidden">
          <Activity mode={missing ? "visible" : "hidden"}>
            <p className="text-sm font-medium text-destructive">
              Falta o valor. Escreva como em “{entry.title || "Padaria"} 12,50”.
            </p>
          </Activity>
        </div>
        <Activity mode={writing ? "visible" : "hidden"}>
          <div className="grid gap-3">
            <EntryParts entry={entry} tags={tags} onEdit={edit} />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <ToggleGroup label="Tipo" value={entry.kind} options={KINDS} onChange={setKind} />
              <p className="text-sm text-muted-foreground">Toque numa parte para corrigir.</p>
            </div>
          </div>
        </Activity>
        <Activity mode={!writing && repeats ? "visible" : "hidden"}>
          <Repeats />
        </Activity>
      </div>
    </form>
  );
}
