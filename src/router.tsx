import { createRouter } from "@tanstack/react-router";

import { Failure } from "./features/failure";
import { routeTree } from "./routeTree.gen";

export function getRouter() {
  return createRouter({
    routeTree,
    defaultErrorComponent: Failure,
    defaultPreload: "intent",
    // As telas leem do aparelho: não há dado de rota para envelhecer.
    defaultPreloadStaleTime: Number.POSITIVE_INFINITY,
    // Só trocar de tela anima; mudar um filtro na mesma tela, não.
    defaultViewTransition: { types: ({ pathChanged }) => (pathChanged ? ["tela"] : false) },
    scrollRestoration: true,
  });
}

declare module "@tanstack/react-router" {
  interface Register {
    router: ReturnType<typeof getRouter>;
  }
}
