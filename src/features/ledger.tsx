import { IconSearch } from "@tabler/icons-react";
import { useHotkey } from "@tanstack/react-hotkeys";
import { useWindowVirtualizer } from "@tanstack/react-virtual";
import { cn } from "cn";
import { Activity, useDeferredValue, useLayoutEffect, useRef, useState } from "react";

import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Select } from "../components/ui/select";
import { ToggleGroup } from "../components/ui/toggle-group";
import { useTags, useToday, useTransactions } from "../data/hooks";
import { formatDay, formatMonth, monthOf } from "../domain/dates";
import { filterTransactions, ledgerRows, type Filters } from "../domain/filter";
import { formatMoney } from "../domain/money";
import { totalsOf } from "../domain/summary";
import type { Tag, Transaction } from "../domain/types";
import { EmptyState } from "../ui/empty-state";
import { PageBody, PageTitle } from "../ui/section";
import { TagDot } from "../ui/tag-mark";
import { sampleMonth, SampleRow } from "./sample";
import { newTransaction } from "./stores";
import { ROW_LINE, TransactionRow } from "./transaction-row";

const KINDS = [
  { value: "all", label: "Tudo" },
  { value: "expense", label: "Gastos" },
  { value: "income", label: "Entradas" },
] as const;

const SEARCH_ID = "buscar";

export function Ledger({ filters, onChange }: { filters: Filters; onChange: (next: Filters) => void }) {
  const transactions = useTransactions();
  const tags = useTags();
  const today = useToday();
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
  const empty = transactions.length === 0;
  const filtered = !empty && Boolean(search || filters.tipo || filters.rotulo || filters.mes);

  return (
    <>
      <PageTitle title="Lançamentos" />
      <PageBody>
        <Activity mode={empty ? "hidden" : "visible"}>
          <search className="grid gap-3 md:grid-cols-[1fr_auto_11rem_12rem]">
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
            <ToggleGroup
              label="Tipo de lançamento"
              value={filters.tipo ?? "all"}
              options={KINDS}
              onChange={(value) => onChange({ tipo: value === "all" ? undefined : value })}
            />
            <div className="grid grid-cols-2 gap-3 md:contents">
              <Select
                label="Rótulo"
                value={filters.rotulo ?? ""}
                options={[
                  { value: "", label: "Todos os rótulos" },
                  ...tags.map((tag) => ({ value: tag.id, label: tag.name, icon: <TagDot color={tag.color} /> })),
                  { value: "sem", label: "Sem rótulo" },
                ]}
                onChange={(rotulo) => onChange({ rotulo: rotulo || undefined })}
              />
              <Select
                label="Mês"
                value={filters.mes ?? ""}
                options={[
                  { value: "", label: "Todos os meses" },
                  ...months.map((month) => ({ value: month, label: formatMonth(month) })),
                ]}
                onChange={(mes) => onChange({ mes: mes || undefined })}
              />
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
        </Activity>
        <Activity mode={count === 0 ? "visible" : "hidden"}>
          <div className={filtered ? "mt-8" : ""}>
            {filtered ? (
              <EmptyState
                title="Nada com esses filtros"
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      setTyped(null);
                      onChange({ busca: undefined, tipo: undefined, rotulo: undefined, mes: undefined });
                    }}>
                    Limpar filtros
                  </Button>
                }>
                Tente outra palavra ou volte a ver todos os lançamentos.
              </EmptyState>
            ) : (
              <EmptyState
                title="Nenhum lançamento ainda"
                example={
                  <ul className="esmaecer">
                    {sampleMonth(today)
                      .slice(0, 6)
                      .map((item) => (
                        <SampleRow key={item.id} item={item} day={today} />
                      ))}
                  </ul>
                }
                action={
                  <>
                    <Button onClick={() => newTransaction("expense")}>Anotar um gasto</Button>
                    <Button variant="outline" onClick={() => newTransaction("income")}>
                      Anotar uma entrada
                    </Button>
                  </>
                }>
                Tudo o que você gasta e recebe fica aqui, do mais novo ao mais antigo, com busca e filtros.
              </EmptyState>
            )}
          </div>
        </Activity>
        <VirtualLedger items={shown} tags={tags} />
      </PageBody>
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
    <ul ref={list} className="relative -mx-3" style={{ height: virtualizer.getTotalSize() }}>
      {virtualizer.getVirtualItems().map(({ key, index, start }) => {
        const row = rows[index]!;
        return (
          <li
            key={key}
            ref={virtualizer.measureElement}
            data-index={index}
            className={cn("absolute inset-x-0 top-0", row.type === "item" && ROW_LINE)}
            style={{ transform: `translateY(${start - margin}px)` }}>
            {row.type === "day" ? (
              <h2 className="flex items-baseline justify-between px-3 pt-5 pb-1.5 text-sm font-semibold">
                {formatDay(row.day, today)}
                <Activity mode={row.count > 1 ? "visible" : "hidden"}>
                  <span className="font-normal text-muted-foreground valores">
                    Saldo do dia {row.cents > 0 ? "+" : ""}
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
