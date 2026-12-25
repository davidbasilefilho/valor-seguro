import { IconPlus, IconTrash } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { Activity, useState } from "react";

import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { ToggleGroup } from "../components/ui/toggle-group";
import { removeBudget, saveBudget } from "../data/actions";
import { useBudgets, useSpace, useTags, useToday, useTransactions } from "../data/hooks";
import { budgetStatus } from "../domain/budgets";
import { addDays, formatDayShort, monthOf, monthRange } from "../domain/dates";
import { isDay } from "../domain/limits";
import { formatDecimal, moneyError, parseMoney } from "../domain/money";
import { incomeOnlyTags } from "../domain/summary";
import { missingTag } from "../domain/tag-words";
import type { Budget } from "../domain/types";
import { EmptyState } from "../ui/empty-state";
import { DateField, FormField, MoneyField } from "../ui/form-field";
import { PageBody, PageTitle } from "../ui/section";
import { TagName } from "../ui/tag-mark";
import { TagPicker } from "../ui/tag-picker";
import { BudgetMeter } from "./budget-meter";
import { sampleBudget, sampleMonth } from "./sample";

type Editing = { open: boolean; budget: Budget | null; round: number };

export function BudgetsPage() {
  const budgets = useBudgets();
  const transactions = useTransactions();
  const tags = useTags();
  const today = useToday();
  const sampleStart = addDays(today, -8);
  const [editing, setEditing] = useState<Editing>({ open: false, budget: null, round: 0 });
  const edit = (budget: Budget | null) => setEditing(({ round }) => ({ open: true, budget, round: round + 1 }));
  const close = () => setEditing((current) => ({ ...current, open: false }));
  return (
    <>
      <PageTitle
        title="Orçamentos"
        action={
          <Activity mode={budgets.length === 0 ? "hidden" : "visible"}>
            <Button variant="faixaForte" size="lg" onClick={() => edit(null)}>
              <IconPlus aria-hidden />
              Novo orçamento
            </Button>
          </Activity>
        }>
        Quanto você quer gastar, por mês ou por período, e quanto ainda dá.
      </PageTitle>
      <PageBody>
        <Activity mode={budgets.length === 0 ? "visible" : "hidden"}>
          <div>
            <EmptyState
              title="Nenhum orçamento ainda"
              example={
                <ul className="grid gap-8 border-t pt-5">
                  {[
                    sampleBudget(today, sampleStart, "Tudo do mês", 240000, []),
                    sampleBudget(today, sampleStart, "Mercado", 60000, ["Mercado"]),
                    sampleBudget(today, sampleStart, "Restaurantes", 20000, ["Restaurantes"]),
                  ].map((budget) => (
                    <li key={budget.id}>
                      <BudgetMeter budget={budget} status={budgetStatus(budget, sampleMonth(today), today)} />
                    </li>
                  ))}
                </ul>
              }
              action={<Button onClick={() => edit(null)}>Criar um orçamento</Button>}>
              Escolha quanto quer gastar por mês e veja quanto ainda dá por dia. Um bom começo é o gasto que mais foge
              do controle, como mercado ou restaurantes.
            </EmptyState>
          </div>
        </Activity>
        <ul className="-mt-8 md:-mt-10">
          {budgets.map((budget) => {
            const own = tags.filter((tag) => budget.tagIds.includes(tag.id));
            return (
              <li
                key={budget.id}
                className="grid gap-x-16 gap-y-5 border-b py-8 transition-opacity duration-200 md:grid-cols-[minmax(0,1fr)_20rem] md:py-10 starting:opacity-0">
                <BudgetMeter budget={budget} status={budgetStatus(budget, transactions, today)} />
                <div className="flex items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-sm text-muted-foreground">
                    <span>
                      {budget.range
                        ? `${formatDayShort(budget.range.start)} a ${formatDayShort(budget.range.end)}`
                        : "Renova todo mês"}
                    </span>
                    {own.map((tag) => (
                      <TagName key={tag.id} tag={tag} />
                    ))}
                    <Activity mode={own.length === 0 ? "visible" : "hidden"}>
                      <span>{budget.tagIds.length === 0 ? "Todos os gastos" : "Os rótulos dele foram apagados"}</span>
                    </Activity>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => edit(budget)} aria-label={`Editar ${budget.name}`}>
                    Editar
                  </Button>
                </div>
              </li>
            );
          })}
        </ul>
      </PageBody>
      <Dialog open={editing.open} onOpenChange={(open) => !open && close()}>
        <DialogContent>
          <DialogTitle>{editing.budget ? "Editar orçamento" : "Novo orçamento"}</DialogTitle>
          <BudgetForm key={editing.round} budget={editing.budget} onDone={close} />
        </DialogContent>
      </Dialog>
    </>
  );
}

const PERIODS = [
  { value: "monthly", label: "Todo mês" },
  { value: "range", label: "Entre duas datas" },
] as const;

function BudgetForm({ budget, onDone }: { budget: Budget | null; onDone: () => void }) {
  const space = useSpace();
  const tags = useTags();
  const today = useToday();
  const month = monthRange(monthOf(today));
  const incomeOnly = incomeOnlyTags(useTransactions(), tags);
  const form = useForm({
    defaultValues: {
      name: budget?.name ?? "",
      limit: budget ? formatDecimal(budget.limitCents) : "",
      tagIds: budget?.tagIds ?? [],
      newTags: [] as string[],
      period: budget?.range ? "range" : "monthly",
      start: budget?.range?.start ?? month.start,
      end: budget?.range?.end ?? month.end,
    },
    onSubmit: ({ value }) => {
      saveBudget(space, budget?.id ?? null, {
        name: value.name.trim(),
        limitCents: parseMoney(value.limit)!,
        tagIds: [...value.tagIds],
        newTags: value.newTags,
        range: value.period === "range" ? { start: value.start, end: value.end } : null,
      });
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
        validators={{ onSubmit: ({ value }) => (value.trim() ? undefined : "Dê um nome, como Mercado.") }}>
        {(field) => <FormField field={field} label="Nome" maxLength={80} autoComplete="off" />}
      </form.Field>
      <form.Field name="limit" validators={{ onSubmit: ({ value }) => moneyError(value, "800") }}>
        {(field) => <MoneyField field={field} label="Limite" />}
      </form.Field>
      <form.Subscribe selector={({ values }) => [values.tagIds, values.newTags, values.name] as const}>
        {([tagIds, newTags, name]) => (
          <TagPicker
            legend="O que conta"
            hint="Sem escolher nenhum, conta todos os gastos."
            except={incomeOnly}
            tagIds={tagIds}
            newTags={newTags}
            suggestion={missingTag(name, tags)}
            onChange={(ids) => form.setFieldValue("tagIds", ids)}
            onNewTags={(names) => form.setFieldValue("newTags", names)}
          />
        )}
      </form.Subscribe>
      <form.Field name="period">
        {(field) => (
          <ToggleGroup label="Período" value={field.state.value} options={PERIODS} onChange={field.handleChange} />
        )}
      </form.Field>
      <form.Subscribe selector={({ values }) => values.period}>
        {(period) => (
          <Activity mode={period === "range" ? "visible" : "hidden"}>
            <div className="grid gap-4 sm:grid-cols-2">
              <form.Field
                name="start"
                validators={{ onSubmit: ({ value }) => (isDay(value) ? undefined : "Escolha o começo.") }}>
                {(field) => <DateField field={field} label="Começa" today={today} />}
              </form.Field>
              <form.Field
                name="end"
                validators={{
                  onSubmit: ({ value, fieldApi }) =>
                    isDay(value) && value >= fieldApi.form.getFieldValue("start")
                      ? undefined
                      : "Precisa ser depois do começo.",
                }}>
                {(field) => <DateField field={field} label="Termina" today={today} />}
              </form.Field>
            </div>
          </Activity>
        )}
      </form.Subscribe>
      <div className="flex gap-2">
        <Activity mode={budget ? "visible" : "hidden"}>
          <Button
            type="button"
            variant="destructive"
            size="lg"
            onClick={() => {
              if (budget) removeBudget(space, budget);
              onDone();
            }}>
            <IconTrash aria-hidden />
            Apagar
          </Button>
        </Activity>
        <Button type="submit" size="lg" className="flex-1">
          {budget ? "Salvar" : "Criar orçamento"}
        </Button>
      </div>
    </form>
  );
}
