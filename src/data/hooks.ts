import { useLiveQuery } from "@tanstack/react-db";
import { createStore, useSelector } from "@tanstack/react-store";

import { today } from "../domain/dates";
import { spaceStore } from "./current";
import { viewsOf } from "./views";

/** O espaço aberto. As telas do app só aparecem depois de ele abrir. */
export function useSpace() {
  const space = useSelector(spaceStore, (state) => state);
  if (!space) throw new Error("Nenhum espaço aberto.");
  return space;
}

export const useTags = () => useLiveQuery(viewsOf(useSpace()).tags).data;
/** Do mais novo para o mais antigo. */
export const useTransactions = () => useLiveQuery(viewsOf(useSpace()).transactions).data;
export const useBudgets = () => useLiveQuery(viewsOf(useSpace()).budgets).data;

const todayStore = createStore(today());
if (typeof document !== "undefined") {
  // O app fica aberto de um dia para o outro: confere a data quando a pessoa volta e a cada minuto.
  const refresh = () => todayStore.setState(() => today());
  document.addEventListener("visibilitychange", refresh);
  setInterval(refresh, 60_000);
}

export const useToday = () => useSelector(todayStore, (state) => state);
