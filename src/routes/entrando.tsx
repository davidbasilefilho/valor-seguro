import { createFileRoute } from "@tanstack/react-router";

import { GoogleReturnPage } from "../features/access";

/** A volta do Google. `novo` diz que a conta acabou de ser criada; `error`, que não deu certo. */
export const Route = createFileRoute("/entrando")({
  ssr: false,
  validateSearch: ({ novo, error }: Record<string, unknown>): { novo?: true; error?: string } => ({
    ...(novo === undefined ? {} : { novo: true }),
    ...(typeof error === "string" ? { error } : {}),
  }),
  head: () => ({ meta: [{ title: "Entrar com o Google · Valor Seguro" }] }),
  component: Page,
});

function Page() {
  const { novo, error } = Route.useSearch();
  return <GoogleReturnPage isNew={novo === true} error={error} />;
}
