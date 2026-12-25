import { createFileRoute } from "@tanstack/react-router";

import { loadOptions } from "../data/auth";
import { NewPasswordPage } from "../features/access";

export const Route = createFileRoute("/nova-senha")({
  ssr: false,
  validateSearch: ({ token }: Record<string, unknown>): { token?: string } =>
    typeof token === "string" ? { token } : {},
  loader: async () => (await loadOptions())?.passwordReset ?? false,
  head: () => ({ meta: [{ title: "Nova senha · Valor Seguro" }, { name: "referrer", content: "no-referrer" }] }),
  component: Page,
});

function Page() {
  return <NewPasswordPage token={Route.useSearch().token} enabled={Route.useLoaderData()} />;
}
