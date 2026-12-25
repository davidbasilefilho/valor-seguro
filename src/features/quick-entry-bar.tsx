import { IconCornerDownLeft, IconForms } from "@tabler/icons-react";
import { useSelector } from "@tanstack/react-store";
import { cn } from "cn";
import { Activity, useState } from "react";

import { Button } from "../components/ui/button";
import { EntryField } from "../components/ui/entry-field";
import { ToggleGroup } from "../components/ui/toggle-group";
import { addTransaction } from "../data/actions";
import { useSpace, useTags, useToday, useTransactions } from "../data/hooks";
import { parseQuickEntry, splitEntries, tagCompletions, unfinishedTag } from "../domain/quick-entry";
import { incomeOnlyTags } from "../domain/summary";
import { rankTags } from "../domain/tag-words";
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
  const [joined, setJoined] = useState(false);

  const setText = (next: string) => {
    quickText.setState(() => next);
    setMissing(false);
    if (next.trim() === "") setJoined(false);
  };
  const parsed = parseQuickEntry(text, { today, tags, history });
  const entry = { ...parsed, kind: kind ?? parsed.kind };
  const incomeOnly = incomeOnlyTags(history, tags);
  const split = splitEntries(text, { today, tags, history });
  const several = !joined && split.length > 0;
  const shown = several ? { ...entry, parts: split.flatMap(({ parts }) => parts) } : entry;
  const completions = tagCompletions(text, rankTags(tags, entry.title, entry.kind, incomeOnly));
  const unfinished = unfinishedTag(text, tags);
  const repeats = useRepeats().length > 0;
  const writing = text.trim() !== "";
  const open = writing || missing || (focused && repeats);

  const clear = () => {
    setText("");
    setKind(null);
    setJoined(false);
  };
  const submit = () => {
    // "#la" com "Lazer" na tela é um rótulo pela metade: completa, e o próximo Enter lança.
    if (unfinished !== null && completions[0]) {
      setText(completions[0].text);
      focusQuickEntry();
      return;
    }
    if (entry.amountCents === null) {
      setMissing(true);
      focusQuickEntry();
      return;
    }
    for (const one of several ? split : [entry]) addTransaction(space, draftOf(one, tags));
    clear();
    setFocused(false);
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
      className="sticky top-0 z-20 bg-faixa py-2 [view-transition-name:barra]">
      <div className="folha">
        <div className="group relative">
          <EntryField
            id={QUICK_ENTRY_ID}
            label="Anote um gasto ou uma entrada"
            placeholder="ex.: almoço 32,50"
            text={text}
            entry={shown}
            tags={tags}
            onText={setText}
            invalid={missing}
            describedBy="lancar-ajuda"
            className={cn(
              "border-transparent focus-within:border-faixa-foco",
              open && "rounded-b-none border-b-border focus-within:border-b-border"
            )}>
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
              "absolute inset-x-0 top-full grid gap-3 rounded-b-lg border-2 border-t-0 border-transparent bg-card px-4 pt-3 pb-4 shadow-lg transition-[opacity,border-color] duration-150 group-focus-within:border-faixa-foco",
              missing && "border-destructive group-focus-within:border-destructive",
              open ? "" : "invisible opacity-0"
            )}>
            <Activity mode={completions.length > 0 ? "visible" : "hidden"}>
              <div className="-m-1 flex gap-2 overflow-x-auto p-1">
                {completions.map(({ tag, text: next }, index) => (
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
                    <Activity mode={index === 0 && unfinished !== null ? "visible" : "hidden"}>
                      <IconCornerDownLeft aria-hidden className="text-muted-foreground" />
                    </Activity>
                  </Button>
                ))}
                <Activity mode={unfinished ? "visible" : "hidden"}>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setText(`${text} `);
                      focusQuickEntry();
                    }}>
                    Criar o rótulo “{unfinished}”
                  </Button>
                </Activity>
              </div>
            </Activity>
            <div id="lancar-ajuda" aria-live="polite" className="empty:hidden">
              <Activity mode={missing ? "visible" : "hidden"}>
                <p className="text-sm font-medium text-destructive">
                  Falta o valor. Escreva como em “{entry.title || "Padaria"} 12,50”.
                </p>
              </Activity>
            </div>
            <Activity mode={writing && several ? "visible" : "hidden"}>
              <div className="grid gap-3">
                {split.map((one, index) => (
                  // A ordem é a da frase.
                  // oxlint-disable-next-line react/no-array-index-key
                  <EntryParts key={index} entry={one} tags={tags} />
                ))}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm text-muted-foreground">São {split.length} lançamentos separados.</p>
                  <Button variant="outline" size="sm" onClick={() => setJoined(true)}>
                    É um só
                  </Button>
                </div>
              </div>
            </Activity>
            <Activity mode={writing && !several ? "visible" : "hidden"}>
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
        </div>
      </div>
    </form>
  );
}
