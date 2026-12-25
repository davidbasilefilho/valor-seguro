import { IconSearch } from "@tabler/icons-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { Activity, useDeferredValue, useLayoutEffect, useRef, useState } from "react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { useTags, useToday, useTransactions } from "../data/hooks";
import { formatDay, formatMonth, monthOf } from "../domain/dates";
import { filterTransactions, ledgerRows, type Filters } from "../domain/filter";
import { formatMoney } from "../domain/money";
import { totalsOf } from "../domain/summary";
import type { Tag, Transaction } from "../domain/types";
import { Choice } from "../ui/choice";
import { PageTitle } from "../ui/section";
import { focusQuickEntry } from "./quick-entry-bar";
import { TransactionRow } from "./transaction-row";

const KINDS = [
  { value: "all", label: "Tudo" },
  { value: "expense", label: "Saídas" },
  { value: "income", label: "Entradas" },
] as const;

const select =
  "h-11 min-w-0 rounded-md border border-input bg-background px-3 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50";
const SEARCH_ID = "buscar";

export function Ledger({ filters, onChange }: { filters: Filters; onChange: (next: Filters) => void }) {
  const transactions = useTransactions();
  const tags = useTags();
  // Enquanto a pessoa digita vale o campo; fora dele, o endereço, que muda também pelo menu.
  const [typed, setTyped] = useState<string | null>(null);
  const search = typed ?? filters.busca ?? "";
  useHotkey("/", () => document.getElementById(SEARCH_ID)?.focus());
  const busca = useDeferredValue(search);
  const shown = filterTransactions(transactions, tags, { ...filters, busca });
  const { incomeCents, expenseCents, count } = totalsOf(shown);
  const months = [
    ...new Set([...transactions.map((item) => monthOf(item.date)), ...(filters.mes ? [filters.mes] : [])]),
  ]
    .toSorted()
    .toReversed();
  const filtered = Boolean(search || filters.tipo || filters.rotulo || filters.mes);

  return (
    <>
      <PageTitle title="Lançamentos" />
      <search className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
        <div className="relative">
          <IconSearch
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id={SEARCH_ID}
            type="search"
            aria-label="Buscar lançamentos"
            placeholder="Buscar por título, anotação ou rótulo"
            value={search}
            onFocus={() => setTyped(search)}
            onBlur={() => setTyped(null)}
            onChange={(event) => {
              setTyped(event.target.value);
              onChange({ busca: event.target.value || undefined });
            }}
            className="pl-10"
          />
        </div>
        <Choice
          label="Tipo de lançamento"
          value={filters.tipo ?? "all"}
          options={KINDS}
          onChange={(value) => onChange({ tipo: value === "all" ? undefined : value })}
        />
        <div className="grid grid-cols-2 gap-3 md:contents">
          <select
            aria-label="Rótulo"
            className={select}
            value={filters.rotulo ?? ""}
            onChange={(event) => onChange({ rotulo: event.target.value || undefined })}>
            <option value="">Todos os rótulos</option>
            {tags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
            <option value="sem">Sem rótulo</option>
          </select>
          <select
            aria-label="Mês"
            className={select}
            value={filters.mes ?? ""}
            onChange={(event) => onChange({ mes: event.target.value || undefined })}>
            <option value="">Todos os meses</option>
            {months.map((month) => (
              <option key={month} value={month}>
                {formatMonth(month)}
              </option>
            ))}
          </select>
        </div>
      </search>
      <output className="mt-5 flex flex-wrap gap-x-5 border-b pb-3 text-sm text-muted-foreground valores">
        <span>
          <strong className="font-semibold text-foreground">{count.toLocaleString("pt-BR")}</strong>{" "}
          {count === 1 ? "lançamento" : "lançamentos"}
        </span>
        <span>
          Entrou <strong className="font-semibold text-entrada">{formatMoney(incomeCents)}</strong>
        </span>
        <span>
          Saiu <strong className="font-semibold text-foreground">{formatMoney(expenseCents)}</strong>
        </span>
      </output>
      <Activity mode={count === 0 ? "visible" : "hidden"}>
        <div className="grid justify-items-start gap-4 py-12">
          <p className="text-xl titulo">{filtered ? "Nada com esses filtros" : "Nenhum lançamento ainda"}</p>
          <Button
            variant={filtered ? "outline" : "default"}
            className="px-4"
            onClick={() => {
              if (!filtered) return focusQuickEntry();
              setTyped(null);
              onChange({ busca: undefined, tipo: undefined, rotulo: undefined, mes: undefined });
            }}>
            {filtered ? "Limpar filtros" : "Lançar o primeiro"}
          </Button>
        </div>
      </Activity>
      <VirtualLedger items={shown} tags={tags} />
    </>
  );
}

/** Só as linhas à vista existem na página, então anos de lançamentos rolam como uma semana. */
function VirtualLedger({ items, tags }: { items: readonly Transaction[]; tags: readonly Tag[] }) {
  "use no memo"; // O virtualizador muda por dentro sem trocar de referência; memorizado, a lista congelaria ao rolar.
  const today = useToday();
  const rows = ledgerRows(items);
  const list = useRef<HTMLUListElement>(null);
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    // Os filtros quebram de linha conforme a largura, e a lista desce junto.
    const measure = () => setMargin(list.current?.offsetTop ?? 0);
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    measure();
    return () => observer.disconnect();
  }, []);
  // O compilador deixa este componente sem memoização, que é o que o Virtual pede.
  // oxlint-disable-next-line react/incompatible-library
  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize: (index) => (rows[index]?.type === "day" ? 52 : 60),
    getItemKey: (index) => {
      const row = rows[index]!;
      return row.type === "day" ? row.day : row.item.id;
    },
    overscan: 10,
    scrollMargin: margin,
  });
  return (
    <ul ref={list} className="relative -mx-2" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map(({ key, index, start }) => {
        const row = rows[index]!;
        return (
          <li
            key={key}
            ref={virtualizer.measureElement}
            data-index={index}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${start - margin}px)` }}>
            {row.type === "day" ? (
              <h2 className="flex items-baseline justify-between px-2 pt-5 pb-1.5 text-sm font-semibold">
                {formatDay(row.day, today)}
                <Activity mode={row.count > 1 ? "visible" : "hidden"}>
                  <span className="font-normal text-muted-foreground valores">
                    <span className="sr-only">Saldo do dia: </span>
                    {formatMoney(row.cents)}
                  </span>
                </Activity>
              </h2>
            ) : (
              <TransactionRow item={row.item} tags={tags} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
