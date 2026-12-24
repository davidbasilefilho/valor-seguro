import { createFileRoute } from "@tanstack/react-router";

import { TagsPage } from "../features/tags-page";

export const Route = createFileRoute("/_app/rotulos")({
  head: () => ({ meta: [{ title: "Rótulos · Valor Seguro" }] }),
  component: TagsPage,
});
