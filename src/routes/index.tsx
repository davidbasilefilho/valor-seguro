import { createFileRoute } from "@tanstack/react-router";

import { Landing } from "../features/landing";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Valor Seguro: seus gastos, anotados numa frase" }] }),
  component: Landing,
});
