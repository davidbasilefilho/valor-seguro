import { createFileRoute, redirect } from "@tanstack/react-router";
import { useSelector } from "@tanstack/react-store";

import { spaceStore } from "../data/current";
import { AppLayout } from "../features/app-layout";

export const Route = createFileRoute("/_app")({
  // Os dados estão no aparelho: não há o que o servidor desenhar.
  ssr: false,
  beforeLoad: async () => {
    // À parte, para a capa e a entrada não carregarem o banco local.
    const { openSpace } = await import("../data/current");
    if (!(await openSpace())) throw redirect({ to: "/", replace: true });
  },
  component: App,
});

/** Cada espaço monta as telas do zero; ao sair da conta elas somem antes de os dados fecharem. */
function App() {
  const space = useSelector(spaceStore, (state) => state);
  return (space ? [space] : []).map(({ id }) => <AppLayout key={id} />);
}
