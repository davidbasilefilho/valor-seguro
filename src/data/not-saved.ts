import { toasts } from "../ui/toasts";
import { Rejected } from "./space";

/** Avisa que uma mudança saiu da tela sem ter sido salva. */
export const notSaved = (error: unknown) =>
  toasts.add({
    title: "Uma mudança não foi salva",
    description:
      error instanceof Rejected
        ? error.message
        : "O navegador não conseguiu guardar. Veja se o aparelho está sem espaço.",
    priority: "high",
  });
