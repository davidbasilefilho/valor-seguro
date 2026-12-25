import { createFileRoute } from "@tanstack/react-router";

import { parseMonth } from "../domain/dates";
import { Dashboard } from "../features/dashboard";

export const Route = createFileRoute("/_app/painel")({
  validateSearch: ({ mes }: Record<string, unknown>): { mes?: string } => ({ mes: parseMonth(mes) }),
  head: () => ({ meta: [{ title: "Painel · Valor Seguro" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  return <Dashboard month={Route.useSearch().mes} />;
}
