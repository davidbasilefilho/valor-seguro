import { createStore } from "@tanstack/react-store";

import type { TransactionDraft } from "../data/actions";
import { today } from "../domain/dates";
import type { Kind } from "../domain/types";
import type { EntryPart } from "../ui/entry-parts";

/** A frase que está sendo escrita. Fica fora do componente porque os exemplos também a preenchem. */
export const quickText = createStore("");

type Editor = { open: boolean; id: string | null; draft: TransactionDraft | null; focus: EntryPart };

/** O campo da frase, para quem precisa levar o foco até ele. */
export const QUICK_ENTRY_ID = "lancar";

/** O que o formulário completo está editando; `id` nulo é um lançamento novo. */
export const editor = createStore<Editor>({ open: false, id: null, draft: null, focus: "amount" });

export const editTransaction = (id: string | null, draft: TransactionDraft, focus: EntryPart = "amount") =>
  editor.setState(() => ({ open: true, id, draft, focus }));
export const closeEditor = () => editor.setState((state) => ({ ...state, open: false }));

/** Abre o formulário em branco. */
export const newTransaction = (kind: Kind = "expense") =>
  editTransaction(null, { title: "", notes: "", kind, amountCents: 0, date: today(), tagIds: [], newTags: [] });
