import { useSelector } from "@tanstack/react-store";
import { useSyncExternalStore } from "react";

import { sessionStore } from "../data/session";

/**
 * Quem usa o app neste aparelho. Vazio na página pronta que vem do servidor e até a hidratação, para o HTML das duas
 * bater.
 */
export const useSessionKind = () => {
  const mounted = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );
  const kind = useSelector(sessionStore, (session) => session?.kind);
  return mounted ? kind : undefined;
};
