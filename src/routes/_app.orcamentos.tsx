import { createFileRoute } from "@tanstack/react-router";

import { BudgetsPage } from "../features/budgets-page";

export const Route = createFileRoute("/_app/orcamentos")({
  head: () => ({ meta: [{ title: "Orçamentos · Valor Seguro" }] }),
  component: BudgetsPage,
});
