import { createFileRoute } from "@tanstack/react-router";

import { Landing } from "../features/landing";

export const Route = createFileRoute("/")({
  head: () => ({ meta: [{ title: "Valor Seguro: saiba para onde vai o seu dinheiro" }] }),
  component: Landing,
});
