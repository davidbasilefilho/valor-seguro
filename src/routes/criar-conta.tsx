import { createFileRoute } from "@tanstack/react-router";

import { SignUpPage } from "../features/access";

export const Route = createFileRoute("/criar-conta")({
  head: () => ({ meta: [{ title: "Criar conta · Valor Seguro" }] }),
  component: SignUpPage,
});
