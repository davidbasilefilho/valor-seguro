import { IconTrash } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { useSelector } from "@tanstack/react-store";
import { Activity } from "react";

import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { Textarea } from "../components/ui/textarea";
import { addTransaction, removeTransaction, saveTransaction, type TransactionDraft } from "../data/actions";
import { useSpace } from "../data/hooks";
import { isDay } from "../domain/limits";
import { formatDecimal, parseMoney } from "../domain/money";
import { Choice } from "../ui/choice";
import { FormField } from "../ui/form-field";
import { TagPicker } from "../ui/tag-picker";
import { closeEditor, editor } from "./stores";

const KINDS = [
  { value: "expense", label: "Saída" },
  { value: "income", label: "Entrada" },
] as const;

export function TransactionEditor() {
  const { open, id, draft } = useSelector(editor, (state) => state);
  return (
    <Dialog open={open} onOpenChange={(next) => !next && closeEditor()}>
      <DialogContent>
        <DialogTitle>{id ? "Editar lançamento" : "Novo lançamento"}</DialogTitle>
        {draft ? <EditorForm key={id ?? "novo"} id={id} draft={draft} /> : <span hidden />}
      </DialogContent>
    </Dialog>
  );
}

function EditorForm({ id, draft }: { id: string | null; draft: TransactionDraft }) {
  const space = useSpace();
  const form = useForm({
    defaultValues: { ...draft, amount: draft.amountCents ? formatDecimal(draft.amountCents) : "" },
    onSubmit: ({ value: { amount, ...value } }) => {
      const next = { ...value, title: value.title.trim(), notes: value.notes.trim(), amountCents: parseMoney(amount)! };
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
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}>
      <form.Field name="kind">
        {(field) => <Choice label="Tipo" value={field.state.value} options={KINDS} onChange={field.handleChange} />}
      </form.Field>
      <div className="grid grid-cols-2 gap-4">
        <form.Field
          name="amount"
          validators={{ onSubmit: ({ value }) => (parseMoney(value) ? undefined : "Escreva um valor, como 84,90.") }}>
          {(field) => <FormField field={field} label="Valor (R$)" inputMode="decimal" autoComplete="off" />}
        </form.Field>
        <form.Field name="date" validators={{ onSubmit: ({ value }) => (isDay(value) ? undefined : "Escolha o dia.") }}>
          {(field) => <FormField field={field} label="Dia" type="date" required />}
        </form.Field>
      </div>
      <form.Field
        name="title"
        validators={{ onSubmit: ({ value }) => (value.trim() ? undefined : "Diga com o que foi.") }}>
        {(field) => <FormField field={field} label="Título" maxLength={120} autoComplete="off" />}
      </form.Field>
      <form.Subscribe selector={({ values }) => [values.tagIds, values.newTags] as const}>
        {([tagIds, newTags]) => (
          <TagPicker
            legend="Rótulos"
            tagIds={tagIds}
            newTags={newTags}
            onChange={(ids) => form.setFieldValue("tagIds", ids)}
            onNewTags={(names) => form.setFieldValue("newTags", names)}
          />
        )}
      </form.Subscribe>
      <form.Field name="notes">
        {(field) => (
          <label htmlFor="anotacao" className="grid gap-1.5 text-sm font-medium">
            Anotação
            <Textarea
              id="anotacao"
              value={field.state.value}
              maxLength={1000}
              className="font-normal"
              onChange={(event) => field.handleChange(event.target.value)}
            />
          </label>
        )}
      </form.Field>
      <div className="flex gap-2">
        <Activity mode={id ? "visible" : "hidden"}>
          <Button type="button" variant="destructive" size="lg" className="px-4" onClick={erase}>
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
