import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { cn } from "cn";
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
import { inMonth, spendByTag, totalsOf } from "../domain/summary";
import { normalize } from "../domain/text";
import type { Tag } from "../domain/types";
import { Bar } from "../ui/bar";
import { EmptyState } from "../ui/empty-state";
import { FormField } from "../ui/form-field";
import { PageBody, PageTitle } from "../ui/section";
import { TagDot } from "../ui/tag-mark";
import { SAMPLE_TAGS, sampleMonth } from "./sample";
import { ROW_LINE } from "./transaction-row";

type Totals = Record<"spent" | "received", ReadonlyMap<string, number>>;
const SIDES = [
  { label: "Saiu", of: (totals: Totals) => totals.spent },
  { label: "Entrou", of: (totals: Totals) => totals.received },
] as const;

type Editing = { open: boolean; tag: Tag | null; round: number };

export function TagsPage() {
  const tags = useTags();
  const transactions = useTransactions();
  const today = useToday();
  const month = monthOf(today);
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

  const sampleSpend = spendByTag(sampleMonth(today), SAMPLE_TAGS);
  const sampleTotal = sampleSpend.reduce((sum, { cents }) => sum + cents, 0);
  const totals = { spent, received };
  const { expenseCents } = totalsOf(inMonth(transactions, month));

  return (
    <>
      <PageTitle
        title="Rótulos"
        action={
          <Activity mode={tags.length === 0 ? "hidden" : "visible"}>
            <Button variant="faixaForte" size="lg" onClick={() => edit(null)}>
              <IconPlus aria-hidden />
              Novo rótulo
            </Button>
          </Activity>
        }>
        Juntam lançamentos parecidos. Aqui, quanto cada um pesou em {formatMonthName(month)}.
      </PageTitle>
      <PageBody>
        <Activity mode={tags.length === 0 ? "visible" : "hidden"}>
          <div>
            <EmptyState
              title="Nenhum rótulo ainda"
              example={
                <ul className="esmaecer">
                  {sampleSpend.map(({ tag, cents }) => (
                    <li key={tag?.id} className="grid gap-2 border-b border-border/60 py-3.5">
                      <span className="flex items-center gap-3">
                        <TagDot color={tag?.color ?? "lobo"} className="size-4" />
                        <span className="flex-1 font-medium">{tag?.name}</span>
                        <span className="font-semibold valores">{formatMoney(cents)}</span>
                      </span>
                      <Bar share={cents / sampleTotal} color={colorVar(tag?.color ?? "lobo")} />
                    </li>
                  ))}
                </ul>
              }
              action={<Button onClick={() => edit(null)}>Criar um rótulo</Button>}>
              Rótulos juntam gastos parecidos, para você ver quanto cada parte da vida custa. Eles também nascem do que
              você anota: “uber 20” cria Transporte, e “ração 90 #pet” cria Pet.
            </EmptyState>
          </div>
        </Activity>
        <ul className="-mx-3 -mt-3">
          {tags.map((tag) => {
            const count = uses.get(tag.id) ?? 0;
            const out = spent.get(tag.id);
            return (
              <li key={tag.id} className={cn("relative transition-opacity duration-200 starting:opacity-0", ROW_LINE)}>
                <Item
                  onClick={() => edit(tag)}
                  className="grid min-h-18 grid-cols-[1rem_minmax(0,1fr)_auto] gap-x-4 gap-y-2 md:min-h-20 md:grid-cols-[1rem_minmax(0,1fr)_minmax(0,1.6fr)_11rem]">
                  <TagDot color={tag.color} className="size-4" />
                  <span className="min-w-0">
                    <span className="block truncate text-lg font-medium">{tag.name}</span>
                    <span className="text-sm text-muted-foreground">
                      {count === 0 ? "Sem lançamentos" : count === 1 ? "1 lançamento" : `${count} lançamentos`}
                    </span>
                  </span>
                  <span className="col-span-2 col-start-2 row-start-2 md:col-span-1 md:col-start-3 md:row-start-1">
                    <Activity mode={out ? "visible" : "hidden"}>
                      <span className="flex items-center gap-3">
                        <Bar share={(out ?? 0) / expenseCents} color={colorVar(tag.color)} className="flex-1" />
                        <span className="w-10 text-right text-sm text-muted-foreground valores">
                          {Math.round(((out ?? 0) / expenseCents) * 100)}%
                        </span>
                      </span>
                    </Activity>
                  </span>
                  <span className="col-start-3 row-start-1 text-right text-sm text-muted-foreground valores md:col-start-4">
                    {SIDES.map(({ of, label }) => (
                      <Activity key={label} mode={of(totals).has(tag.id) ? "visible" : "hidden"}>
                        <span className="block">
                          {label}{" "}
                          <span className="text-base font-semibold text-foreground">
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
      </PageBody>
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
