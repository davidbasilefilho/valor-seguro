import { createStore } from "@tanstack/react-store";

import { notSaved } from "./not-saved";
import { sessionStore } from "./session";
import { Rejected, Space } from "./space";
import { closeViews } from "./views";

/** O espaço aberto nesta aba. */
export const spaceStore = createStore<Space | null>(null);

const afterPaint = () => new Promise<void>((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));

/** O cliente do Convex vem num pedaço à parte, depois de a tela já mostrar os dados do aparelho. */
const loadCloud = async () => {
  await afterPaint();
  const { createCloud } = await import("./cloud");
  return createCloud(import.meta.env.VITE_CONVEX_URL);
};

let opening: { id: string; space: Promise<Space> } | undefined;

/** Abre os dados de quem usa o aparelho, ou devolve `null` se ninguém entrou. */
export async function openSpace(): Promise<Space | null> {
  const session = sessionStore.state;
  if (!session) return null;
  if (opening?.id === session.id) return opening.space;
  const space = Space.open(session.id, session.kind).then((opened) => {
    opened.onRejected = (message) => notSaved(new Rejected(message));
    if (session.kind === "user") opened.connect(loadCloud);
    spaceStore.setState(() => opened);
    return opened;
  });
  opening = { id: session.id, space };
  return space;
}

export async function closeSpace() {
  const space = await opening?.space;
  opening = undefined;
  spaceStore.setState(() => null);
  if (!space) return;
  // As telas saem antes: nenhuma pode ler um espaço que está fechando.
  await new Promise((resolve) => setTimeout(resolve, 0));
  await closeViews(space);
  await space.close();
}
