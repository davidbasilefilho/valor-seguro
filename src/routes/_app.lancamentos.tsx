import { createFileRoute } from "@tanstack/react-router";

import { parseMonth } from "../domain/dates";
import type { Filters } from "../domain/filter";
import { Ledger } from "../features/ledger";

const text = (value: unknown) => (typeof value === "string" && value !== "" ? value : undefined);

export const Route = createFileRoute("/_app/lancamentos")({
  validateSearch: (search: Record<string, unknown>): Filters => ({
    busca: text(search.busca),
    tipo: search.tipo === "expense" || search.tipo === "income" ? search.tipo : undefined,
    rotulo: text(search.rotulo),
    mes: parseMonth(search.mes),
  }),
  head: () => ({ meta: [{ title: "Lançamentos · Valor Seguro" }] }),
  component: LedgerPage,
});

function LedgerPage() {
  const navigate = Route.useNavigate();
  return (
    <Ledger
      filters={Route.useSearch()}
      onChange={(next) =>
        void navigate({ search: (current) => ({ ...current, ...next }), replace: true, resetScroll: false })
      }
    />
  );
}
