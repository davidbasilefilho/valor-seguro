import { createFileRoute } from "@tanstack/react-router";

import { AccountPage } from "../features/account-page";

export const Route = createFileRoute("/_app/conta")({
  head: () => ({ meta: [{ title: "Conta · Valor Seguro" }] }),
  component: AccountPage,
});
