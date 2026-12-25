import { IconPlus, IconTags, IconTrash } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { Activity, useState } from "react";

import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { Item } from "../components/ui/item";
import { SwatchGroup } from "../components/ui/swatch-group";
import { removeTag, saveTag } from "../data/actions";
import { useSpace, useTags, useToday, useTransactions } from "../data/hooks";
import { COLORS, colorVar, nextColor } from "../domain/colors";
import { formatMonthName, monthOf } from "../domain/dates";
import { formatMoney } from "../domain/money";
import { inMonth } from "../domain/summary";
import { normalize } from "../domain/text";
import type { Tag } from "../domain/types";
import { EmptyState } from "../ui/empty-state";
import { FormField } from "../ui/form-field";
import { PageTitle } from "../ui/section";
import { TagDot } from "../ui/tag-mark";

type Totals = Record<"spent" | "received", ReadonlyMap<string, number>>;
const SIDES = [
  { label: "Saiu", of: (totals: Totals) => totals.spent },
  { label: "Entrou", of: (totals: Totals) => totals.received },
] as const;

type Editing = { open: boolean; tag: Tag | null; round: number };

export function TagsPage() {
  const tags = useTags();
  const transactions = useTransactions();
  const month = monthOf(useToday());
  const [editing, setEditing] = useState<Editing>({ open: false, tag: null, round: 0 });
  const edit = (tag: Tag | null) => setEditing(({ round }) => ({ open: true, tag, round: round + 1 }));
  const close = () => setEditing((current) => ({ ...current, open: false }));

  const uses = new Map<string, number>();
  for (const { tagIds } of transactions) for (const id of tagIds) uses.set(id, (uses.get(id) ?? 0) + 1);
  const spent = new Map<string, number>();
  const received = new Map<string, number>();
  for (const { kind, tagIds, amountCents } of inMonth(transactions, month))
    for (const id of tagIds) {
      const totals = kind === "expense" ? spent : received;
      totals.set(id, (totals.get(id) ?? 0) + amountCents);
    }

  const totals = { spent, received };

  return (
    <>
      <PageTitle
        title="Rótulos"
        action={
          <Activity mode={tags.length === 0 ? "hidden" : "visible"}>
            <Button size="lg" onClick={() => edit(null)}>
              <IconPlus aria-hidden />
              Novo rótulo
            </Button>
          </Activity>
        }>
        Juntam lançamentos parecidos. Os valores são os de {formatMonthName(month)}.
      </PageTitle>
      <Activity mode={tags.length === 0 ? "visible" : "hidden"}>
        <div>
          <EmptyState
            icon={IconTags}
            title="Nenhum rótulo"
            action={<Button onClick={() => edit(null)}>Criar um rótulo</Button>}>
            Rótulos juntam gastos parecidos, como mercado ou transporte, para você ver quanto cada parte da vida custa.
          </EmptyState>
        </div>
      </Activity>
      <ul className="grid gap-2 md:grid-cols-2 md:gap-x-4">
        {tags.map((tag) => {
          const count = uses.get(tag.id) ?? 0;
          return (
            <li key={tag.id} className="transition-opacity duration-200 starting:opacity-0">
              <Item onClick={() => edit(tag)} className="min-h-16 border bg-card">
                <TagDot color={tag.color} className="size-4" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{tag.name}</span>
                  <span className="text-sm text-muted-foreground">
                    {count === 0 ? "Sem lançamentos" : count === 1 ? "1 lançamento" : `${count} lançamentos`}
                  </span>
                </span>
                <span className="text-right text-sm text-muted-foreground valores">
                  {SIDES.map(({ of, label }) => (
                    <Activity key={label} mode={of(totals).has(tag.id) ? "visible" : "hidden"}>
                      <span className="block">
                        {label}{" "}
                        <span className="font-semibold text-foreground">
                          {formatMoney(of(totals).get(tag.id) ?? 0)}
                        </span>
                      </span>
                    </Activity>
                  ))}
                </span>
              </Item>
            </li>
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
            <SwatchGroup
              label="Cor"
              value={field.state.value}
              options={COLORS.map(({ name, label }) => ({ value: name, label, color: colorVar(name) }))}
              onChange={field.handleChange}
            />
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
