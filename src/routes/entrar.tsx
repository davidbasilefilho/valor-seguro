import { createFileRoute } from "@tanstack/react-router";

import { SignInPage } from "../features/access";

export const Route = createFileRoute("/entrar")({
  head: () => ({ meta: [{ title: "Entrar · Valor Seguro" }] }),
  component: SignInPage,
});
