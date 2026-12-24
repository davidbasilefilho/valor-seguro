import { createStore } from "@tanstack/react-store";

import type { TransactionDraft } from "../data/actions";

/** A frase que está sendo escrita. Fica fora do componente porque os exemplos e as repetições também a preenchem. */
export const quickText = createStore("");

/** O que o formulário completo está editando; `id` nulo é um lançamento novo. */
export const editor = createStore<{ open: boolean; id: string | null; draft: TransactionDraft | null }>({
  open: false,
  id: null,
  draft: null,
});

export const editTransaction = (id: string | null, draft: TransactionDraft) =>
  editor.setState(() => ({ open: true, id, draft }));
export const closeEditor = () => editor.setState((state) => ({ ...state, open: false }));
