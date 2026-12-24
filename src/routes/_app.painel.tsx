import { createFileRoute } from "@tanstack/react-router";

import { Dashboard } from "../features/dashboard";

export const Route = createFileRoute("/_app/painel")({
  validateSearch: ({ mes }: Record<string, unknown>): { mes?: string } =>
    typeof mes === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(mes) ? { mes } : {},
  head: () => ({ meta: [{ title: "Painel · Valor Seguro" }] }),
  component: DashboardPage,
});

function DashboardPage() {
  return <Dashboard month={Route.useSearch().mes} />;
}
