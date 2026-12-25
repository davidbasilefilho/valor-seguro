import { STARTER_TAGS } from "../domain/starter-tags";
import { toasts } from "../ui/toasts";
import { changesToAdopt } from "./adopt";
import { auth, type User } from "./auth";
import { closeSpace, openSpace } from "./current";
import { eraseSpace, openDisk } from "./disk";
import { sessionStore, setSession } from "./session";
import type { Space } from "./space";

/** Marca os dados de quem usava sem conta até eles terminarem de subir para a conta. */
const GUEST_KEY = "vs:visitante";

const addStarterTags = (space: Space) =>
  space.mutate(({ tags }) => {
    for (const tag of STARTER_TAGS) tags.insert({ id: crypto.randomUUID(), ...tag });
  });

/** Começa a usar sem conta: tudo fica só neste aparelho. */
export async function startAsGuest() {
  setSession({ kind: "guest", id: `v-${crypto.randomUUID()}` });
  const space = await openSpace();
  if (space) await addStarterTags(space);
}

async function enter({ id, name, email }: User, isNew: boolean) {
  const previous = sessionStore.state;
  await closeSpace();
  if (previous?.kind === "guest") localStorage.setItem(GUEST_KEY, previous.id);
  // O aparelho guarda os dados de uma conta por vez.
  else if (previous && previous.id !== id) await eraseSpace(previous.id);
  setSession({ kind: "user", id, name, email });
  const space = await openSpace();
  if (space && isNew && previous?.kind !== "guest") void addStarterTags(space).catch(() => undefined);
}

export const signIn = async (email: string, password: string) => enter(await auth.signIn(email, password), false);
export const signUp = async (name: string, email: string, password: string) =>
  enter(await auth.signUp(name, email, password), true);

/** Fecha e apaga tudo o que é da conta neste aparelho. */
async function forget() {
  const session = sessionStore.state;
  await closeSpace();
  if (session) await eraseSpace(session.id);
  setSession(null);
}

export async function signOut() {
  await auth.signOut();
  await forget();
}

export async function deleteAccount(password: string) {
  await auth.deleteUser(password);
  await forget();
}

/** Apaga os dados de quem usa sem conta. */
export const eraseGuest = forget;

const synced = (space: Space) =>
  new Promise<void>((resolve) => {
    if (space.status.state === "synced") return resolve();
    const { unsubscribe } = space.status.subscribe((status) => {
      if (status !== "synced") return;
      unsubscribe();
      resolve();
    });
  });

/** Leva para a conta o que foi lançado sem conta. Só apaga a cópia do aparelho depois que o servidor confirmou. */
export async function adoptGuestData(space: Space) {
  if (space.kind !== "user" || !localStorage.getItem(GUEST_KEY)) return;
  await synced(space);
  await navigator.locks.request(GUEST_KEY, async () => {
    const guestId = localStorage.getItem(GUEST_KEY);
    if (!guestId) return;
    const disk = await openDisk(guestId);
    const guest = await disk.load();
    disk.close();
    try {
      await space.import(changesToAdopt(guest, space.collections.tags.toArray), `import-${guestId}`);
    } catch {
      toasts.add({
        title: "O que você lançou sem conta ainda não subiu",
        description: "Continua guardado neste aparelho. Vamos tentar de novo na próxima vez que você abrir o app.",
      });
      return;
    }
    localStorage.removeItem(GUEST_KEY);
    await eraseSpace(guestId);
    const count = guest.transactions.length;
    if (count > 0)
      toasts.add({
        title: count === 1 ? "Seu lançamento já está na conta" : `Seus ${count} lançamentos já estão na conta`,
      });
  });
}
