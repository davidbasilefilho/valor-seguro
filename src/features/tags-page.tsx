import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { Activity, useDeferredValue, useState, ViewTransition } from "react";

import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { removeTag, saveTag } from "../data/actions";
import { useSpace, useTags, useToday, useTransactions } from "../data/hooks";
import { COLORS, colorVar, nextColor } from "../domain/colors";
import { formatMonthName, monthOf } from "../domain/dates";
import { formatMoney } from "../domain/money";
import { inMonth } from "../domain/summary";
import { normalize } from "../domain/text";
import type { Tag } from "../domain/types";
import { FormField } from "../ui/form-field";
import { PageTitle } from "../ui/section";
import { TagDot } from "../ui/tag-mark";

type Editing = { open: boolean; tag: Tag | null; round: number };

export function TagsPage() {
  const tags = useDeferredValue(useTags());
  const transactions = useTransactions();
  const month = monthOf(useToday());
  const [editing, setEditing] = useState<Editing>({ open: false, tag: null, round: 0 });
  const edit = (tag: Tag | null) => setEditing(({ round }) => ({ open: true, tag, round: round + 1 }));
  const close = () => setEditing((current) => ({ ...current, open: false }));

  const uses = new Map<string, number>();
  for (const { tagIds } of transactions) for (const id of tagIds) uses.set(id, (uses.get(id) ?? 0) + 1);
  const spent = new Map<string, number>();
  for (const { kind, tagIds, amountCents } of inMonth(transactions, month))
    if (kind === "expense") for (const id of tagIds) spent.set(id, (spent.get(id) ?? 0) + amountCents);

  return (
    <>
      <PageTitle
        title="Rótulos"
        action={
          <Button size="lg" className="px-5" onClick={() => edit(null)}>
            <IconPlus aria-hidden />
            Novo rótulo
          </Button>
        }>
        Também dá para criar um rótulo ao lançar: escreva # e o nome.
      </PageTitle>
      <Activity mode={tags.length === 0 ? "visible" : "hidden"}>
        <p className="border-t py-10 text-muted-foreground">
          Nenhum rótulo. Eles juntam gastos parecidos e contam nos orçamentos.
        </p>
      </Activity>
      <ul className="grid border-t md:grid-cols-2 md:gap-x-12">
        {tags.map((tag) => {
          const count = uses.get(tag.id) ?? 0;
          return (
            <ViewTransition key={tag.id}>
              <li className="border-b">
                <button
                  type="button"
                  onClick={() => edit(tag)}
                  className="flex min-h-16 w-full items-center gap-3.5 rounded-md py-2 text-left outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 md:px-2">
                  <TagDot color={tag.color} className="size-4" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{tag.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {count === 0 ? "Sem lançamentos" : count === 1 ? "1 lançamento" : `${count} lançamentos`}
                    </span>
                  </span>
                  <Activity mode={spent.has(tag.id) ? "visible" : "hidden"}>
                    <span className="text-right valores">
                      <span className="block font-semibold">{formatMoney(spent.get(tag.id) ?? 0)}</span>
                      <span className="text-sm text-muted-foreground">em {formatMonthName(month)}</span>
                    </span>
                  </Activity>
                </button>
              </li>
            </ViewTransition>
          );
        })}
      </ul>
      <Dialog open={editing.open} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogTitle>{editing.tag ? "Editar rótulo" : "Novo rótulo"}</DialogTitle>
          <TagForm key={editing.round} tag={editing.tag} onDone={close} />
        </DialogContent>
      </Dialog>
    </>
  );
}

function TagForm({ tag, onDone }: { tag: Tag | null; onDone: () => void }) {
  const space = useSpace();
  const tags = useTags();
  const form = useForm({
    defaultValues: { name: tag?.name ?? "", color: tag?.color ?? nextColor(tags.map((item) => item.color)) },
    onSubmit: ({ value }) => {
      saveTag(space, tag?.id ?? null, { name: value.name.trim(), color: value.color });
      onDone();
    },
  });
  return (
    <form
      noValidate
      className="grid gap-5"
      onSubmit={(event) => {
        event.preventDefault();
        void form.handleSubmit();
      }}>
      <form.Field
        name="name"
        validators={{
          onSubmit: ({ value }) => {
            if (!value.trim()) return "Dê um nome ao rótulo.";
            const same = tags.some((item) => item.id !== tag?.id && normalize(item.name) === normalize(value));
            return same ? "Já existe um rótulo com esse nome." : undefined;
          },
        }}>
        {(field) => <FormField field={field} label="Nome" maxLength={40} autoComplete="off" />}
      </form.Field>
      <form.Field name="color">
        {(field) => (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">Cor</legend>
            <RadioGroup
              value={field.state.value}
              onValueChange={(value) => field.handleChange(value)}
              className="flex flex-wrap gap-2">
              {COLORS.map(({ name, label }) => (
                <Radio.Root
                  key={name}
                  value={name}
                  aria-label={label}
                  title={label}
                  className="grid size-11 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:ring-2 data-checked:ring-foreground">
                  <span className="size-8 rounded-full" style={{ background: colorVar(name) }} />
                </Radio.Root>
              ))}
            </RadioGroup>
          </fieldset>
        )}
      </form.Field>
      <Activity mode={tag ? "visible" : "hidden"}>
        <p className="text-sm text-muted-foreground">
          Apagar o rótulo não apaga os lançamentos: eles só ficam sem ele.
        </p>
      </Activity>
      <div className="flex gap-2">
        <Activity mode={tag ? "visible" : "hidden"}>
          <Button
            type="button"
            variant="destructive"
            size="lg"
            className="px-4"
            onClick={() => {
              if (tag) removeTag(space, tag);
              onDone();
            }}>
            <IconTrash aria-hidden />
            Apagar
          </Button>
        </Activity>
        <Button type="submit" size="lg" className="flex-1">
          {tag ? "Salvar" : "Criar rótulo"}
        </Button>
      </div>
    </form>
  );
}
