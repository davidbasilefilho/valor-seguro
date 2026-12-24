import { createFileRoute } from "@tanstack/react-router";

import { NewPasswordPage } from "../features/access";

/** Uma consulta pública só, pela API HTTP do Convex, para não baixar o cliente inteiro nesta tela. */
async function loadOptions(): Promise<{ passwordReset: boolean }> {
  try {
    const response = await fetch(`${import.meta.env.VITE_CONVEX_URL}/api/query`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: "auth:options", args: {}, format: "json" }),
    });
    const { value }: { value?: { passwordReset: boolean } } = await response.json();
    return value ?? { passwordReset: false };
  } catch {
    return { passwordReset: false };
  }
}

export const Route = createFileRoute("/nova-senha")({
  ssr: false,
  validateSearch: ({ token }: Record<string, unknown>): { token?: string } =>
    typeof token === "string" ? { token } : {},
  loader: loadOptions,
  head: () => ({ meta: [{ title: "Nova senha · Valor Seguro" }, { name: "referrer", content: "no-referrer" }] }),
  component: Page,
});

function Page() {
  return <NewPasswordPage token={Route.useSearch().token} enabled={Route.useLoaderData().passwordReset} />;
}
