import { IconPencil, IconTrash } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { useSelector } from "@tanstack/react-store";
import { Activity, useRef, useState } from "react";

import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { Label } from "../components/ui/label";
import { Textarea } from "../components/ui/textarea";
import { ToggleGroup } from "../components/ui/toggle-group";
import { addTransaction, removeTransaction, saveTransaction, type TransactionDraft } from "../data/actions";
import { useSpace, useTags, useToday } from "../data/hooks";
import { addDays } from "../domain/dates";
import { isDay } from "../domain/limits";
import { formatDecimal, moneyError, parseMoney } from "../domain/money";
import { missingTag } from "../domain/tag-words";
import type { EntryPart } from "../ui/entry-parts";
import { DateField, FormField, MoneyField } from "../ui/form-field";
import { TagPicker } from "../ui/tag-picker";
import { titleOf } from "./draft";
import { KINDS } from "./kinds";
import { Repeats, useRepeats } from "./repeats";
import { closeEditor, editor, QUICK_ENTRY_ID } from "./stores";

export function TransactionEditor({ phrase }: { phrase: boolean }) {
  const { open, id, draft, focus } = useSelector(editor, (state) => state);
  const form = useRef<HTMLDivElement>(null);
  const toPhrase = useRef(false);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeEditor()}>
      <DialogContent
        finalFocus={() => {
          const wanted = toPhrase.current;
          toPhrase.current = false;
          return wanted ? document.getElementById(QUICK_ENTRY_ID) : true;
        }}
        initialFocus={() => form.current?.querySelector<HTMLElement>(`[data-part=${focus}] :is(input, button)`)}>
        <DialogTitle>{id ? "Editar lançamento" : "Novo lançamento"}</DialogTitle>
        <Activity mode={id || !phrase ? "hidden" : "visible"}>
          <Button
            variant="link"
            size="inline"
            className="min-h-11 justify-self-start text-sm md:min-h-0"
            onClick={() => {
              toPhrase.current = true;
              closeEditor();
            }}>
            <IconPencil aria-hidden />
            Prefiro escrever numa frase
          </Button>
        </Activity>
        <div ref={form} className="min-w-0">
          {draft ? <EditorForm key={id ?? "novo"} id={id} draft={draft} /> : <span hidden />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

const DAYS = [
  { value: "today", label: "Hoje" },
  { value: "yesterday", label: "Ontem" },
  { value: "other", label: "Outro dia" },
] as const;

function DayField({ children, day, onDay }: { children: React.ReactNode; day: string; onDay: (day: string) => void }) {
  const today = useToday();
  const yesterday = addDays(today, -1);
  const [other, setOther] = useState(day !== today && day !== yesterday);
  return (
    <div data-part="date" className="grid gap-2">
      <span className="text-sm font-medium">Dia</span>
      <ToggleGroup
        label="Dia"
        value={other ? "other" : day === today ? "today" : "yesterday"}
        options={DAYS}
        onChange={(value) => {
          setOther(value === "other");
          if (value !== "other") onDay(value === "today" ? today : yesterday);
        }}
      />
      <Activity mode={other ? "visible" : "hidden"}>{children}</Activity>
    </div>
  );
}

function EditorForm({ id, draft }: { id: string | null; draft: TransactionDraft }) {
  const space = useSpace();
  const tags = useTags();
  // Os de quando o formulário abriu: o que acabou de ser lançado não muda a altura da caixa que está fechando.
  const [repeats] = useState(useRepeats());
  const today = useToday();
  const form = useForm({
    defaultValues: { ...draft, amount: draft.amountCents ? formatDecimal(draft.amountCents) : "" },
    onSubmit: ({ value: { amount, ...value } }) => {
      const title = titleOf({ ...value, title: value.title.trim() }, tags);
      const next = { ...value, title, notes: value.notes.trim(), amountCents: parseMoney(amount)! };
      if (id) saveTransaction(space, id, next);
      else addTransaction(space, next);
      closeEditor();
    },
  });
  const erase = () => {
    const row = id && space.collections.transactions.get(id);
    if (row) removeTransaction(space, row);
    closeEditor();
  };
  const part = (name: EntryPart) => ({ "data-part": name });
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}>
      <Activity mode={!id && repeats.length > 0 ? "visible" : "hidden"}>
        <Repeats items={repeats} onDone={closeEditor} />
      </Activity>
      <form.Field name="kind">
        {(field) => (
          <ToggleGroup label="Tipo" value={field.state.value} options={KINDS} onChange={field.handleChange} />
        )}
      </form.Field>
      <div {...part("amount")}>
        <form.Field name="amount" validators={{ onSubmit: ({ value }) => moneyError(value, "84,90") }}>
          {(field) => <MoneyField field={field} label="Valor" large />}
        </form.Field>
      </div>
      <div {...part("title")}>
        <form.Field name="title">
          {(field) => (
            <FormField
              field={field}
              label="O que foi"
              placeholder="Mercado, aluguel…"
              maxLength={120}
              autoComplete="off"
            />
          )}
        </form.Field>
      </div>
      <form.Field name="date" validators={{ onSubmit: ({ value }) => (isDay(value) ? undefined : "Escolha o dia.") }}>
        {(field) => (
          <DayField day={field.state.value} onDay={field.handleChange}>
            <DateField field={field} label="Data" today={today} />
          </DayField>
        )}
      </form.Field>
      <div {...part("tags")}>
        <form.Subscribe selector={({ values }) => [values.tagIds, values.newTags, values.title] as const}>
          {([tagIds, newTags, title]) => (
            <TagPicker
              legend="Rótulos"
              tagIds={tagIds}
              newTags={newTags}
              suggestion={missingTag(title, tags)}
              onChange={(ids) => form.setFieldValue("tagIds", ids)}
              onNewTags={(names) => form.setFieldValue("newTags", names)}
            />
          )}
        </form.Subscribe>
      </div>
      <form.Field name="notes">
        {(field) => (
          <div className="grid gap-1.5">
            <Label htmlFor="anotacao">Anotação</Label>
            <Textarea
              id="anotacao"
              value={field.state.value}
              maxLength={1000}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          </div>
        )}
      </form.Field>
      {/* Preso embaixo: dá para lançar sem rolar, mesmo com o teclado do celular aberto. */}
      <div className="sticky bottom-[calc(-1.25rem-env(safe-area-inset-bottom))] -mx-5 -mb-5 flex gap-2 border-t bg-popover px-5 py-3 sm:-bottom-6 sm:-mx-6 sm:-mb-6 sm:px-6">
        <Activity mode={id ? "visible" : "hidden"}>
          <Button type="button" variant="destructive" size="lg" onClick={erase}>
            <IconTrash aria-hidden />
            Apagar
          </Button>
        </Activity>
        <Button type="submit" size="lg" className="flex-1">
          {id ? "Salvar" : "Lançar"}
        </Button>
      </div>
    </form>
  );
}
