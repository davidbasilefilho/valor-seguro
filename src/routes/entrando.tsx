import { createFileRoute } from "@tanstack/react-router";

import { GoogleReturnPage } from "../features/access";

/** A volta do Google; `error` diz que não deu certo. */
export const Route = createFileRoute("/entrando")({
  ssr: false,
  validateSearch: ({ error }: Record<string, unknown>): { error?: string } =>
    typeof error === "string" ? { error } : {},
  head: () => ({ meta: [{ title: "Entrar com o Google · Valor Seguro" }] }),
  component: Page,
});

function Page() {
  return <GoogleReturnPage error={Route.useSearch().error} />;
}
