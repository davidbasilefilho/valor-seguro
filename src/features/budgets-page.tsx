import { IconGauge, IconPlus, IconTrash } from "@tabler/icons-react";
import { useForm } from "@tanstack/react-form";
import { Activity, useState } from "react";

import { Button } from "../components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "../components/ui/dialog";
import { ToggleGroup } from "../components/ui/toggle-group";
import { removeBudget, saveBudget } from "../data/actions";
import { useBudgets, useSpace, useTags, useToday, useTransactions } from "../data/hooks";
import { budgetStatus } from "../domain/budgets";
import { formatDayShort, monthOf, monthRange } from "../domain/dates";
import { isDay } from "../domain/limits";
import { formatDecimal, parseMoney } from "../domain/money";
import { incomeOnlyTags } from "../domain/summary";
import type { Budget } from "../domain/types";
import { EmptyState } from "../ui/empty-state";
import { DateField, FormField, MoneyField } from "../ui/form-field";
import { PageTitle } from "../ui/section";
import { TagName } from "../ui/tag-mark";
import { TagPicker } from "../ui/tag-picker";
import { BudgetMeter } from "./budget-meter";

type Editing = { open: boolean; budget: Budget | null; round: number };

export function BudgetsPage() {
  // Adiado para o React animar a entrada e a saída dos cartões.
  const budgets = useBudgets();
  const transactions = useTransactions();
  const tags = useTags();
  const today = useToday();
  const [editing, setEditing] = useState<Editing>({ open: false, budget: null, round: 0 });
  const edit = (budget: Budget | null) => setEditing(({ round }) => ({ open: true, budget, round: round + 1 }));
  const close = () => setEditing((current) => ({ ...current, open: false }));
  return (
    <>
      <PageTitle
        title="Orçamentos"
        action={
          <Activity mode={budgets.length === 0 ? "hidden" : "visible"}>
            <Button size="lg" onClick={() => edit(null)}>
              <IconPlus aria-hidden />
              Novo orçamento
            </Button>
          </Activity>
        }>
        Quanto você quer gastar, por mês ou por período, e quanto ainda dá.
      </PageTitle>
      <Activity mode={budgets.length === 0 ? "visible" : "hidden"}>
        <div>
          <EmptyState
            icon={IconGauge}
            title="Nenhum orçamento ainda"
            action={<Button onClick={() => edit(null)}>Criar um orçamento</Button>}>
            Escolha quanto quer gastar por mês e veja quanto ainda dá por dia. Um bom começo é o gasto que mais foge do
            controle, como mercado ou restaurantes.
          </EmptyState>
        </div>
      </Activity>
      <ul className="grid gap-4 md:grid-cols-2">
        {budgets.map((budget) => {
          const own = tags.filter((tag) => budget.tagIds.includes(tag.id));
          return (
            <li
              key={budget.id}
              className="grid content-between gap-4 rounded-lg border bg-card p-5 transition-opacity duration-200 starting:opacity-0">
              <BudgetMeter budget={budget} status={budgetStatus(budget, transactions, today)} />
              <div className="flex items-end justify-between gap-3">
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
  const today = useToday();
  const month = monthRange(monthOf(today));
  const incomeOnly = incomeOnlyTags(useTransactions(), useTags());
  const form = useForm({
    defaultValues: {
      name: budget?.name ?? "",
      limit: budget ? formatDecimal(budget.limitCents) : "",
      tagIds: budget?.tagIds ?? [],
      period: budget?.range ? "range" : "monthly",
      start: budget?.range?.start ?? month.start,
      end: budget?.range?.end ?? month.end,
    },
    onSubmit: ({ value }) => {
      saveBudget(space, budget?.id ?? null, {
        name: value.name.trim(),
        limitCents: parseMoney(value.limit)!,
        tagIds: [...value.tagIds],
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
      <form.Field
        name="limit"
        validators={{ onSubmit: ({ value }) => (parseMoney(value) ? undefined : "Escreva um valor, como 800.") }}>
        {(field) => <MoneyField field={field} label="Limite" />}
      </form.Field>
      <form.Field name="tagIds">
        {(field) => (
          <TagPicker
            legend="O que conta"
            hint="Sem escolher nenhum, conta todos os gastos."
            except={incomeOnly}
            tagIds={field.state.value}
            onChange={field.handleChange}
          />
        )}
      </form.Field>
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
