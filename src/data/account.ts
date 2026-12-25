import { STARTER_TAGS } from "../domain/starter-tags";
import { toasts } from "../ui/toasts";
import { changesToAdopt } from "./adopt";
import { auth, AuthError, googleProblem, type User } from "./auth";
import { closeSpace, openSpace } from "./current";
import { eraseSpace, peekDisk } from "./disk";
import { sessionStore, setSession } from "./session";
import type { Space } from "./space";

/** Os dados de quem usava sem conta e a conta em que a pessoa entrou, até eles passarem de um para a outra. */
const GUEST_KEY = "vs:visitante";
type Adoption = { guestId: string; accountId: string };

function pendingAdoption(accountId: string): string | null {
  try {
    const value = JSON.parse(localStorage.getItem(GUEST_KEY) ?? "null") as Adoption | null;
    return value?.accountId === accountId ? value.guestId : null;
  } catch {
    return null;
  }
}

/** Quantas mudanças desta conta só existem neste aparelho. */
export async function countUnsent(accountId: string) {
  const guestId = pendingAdoption(accountId);
  const guest = guestId ? await peekDisk(guestId) : null;
  const queue = (await peekDisk(accountId))?.queue ?? [];
  return queue.length + (guest ? guest.transactions.length + guest.budgets.length : 0);
}

/** Apaga deste aparelho o que é da conta, inclusive o que ainda ia passar para ela. */
async function eraseAccount(accountId: string) {
  const guestId = pendingAdoption(accountId);
  if (guestId) {
    localStorage.removeItem(GUEST_KEY);
    await eraseSpace(guestId);
  }
  await eraseSpace(accountId);
}

/** Entrar em outra conta apaga a anterior do aparelho; antes, o que é dela precisa ter subido. */
async function checkPrevious(email: string) {
  const previous = sessionStore.state;
  if (previous?.kind !== "user" || previous.email.toLowerCase() === email.toLowerCase()) return;
  const unsent = await countUnsent(previous.id);
  if (unsent > 0)
    throw new AuthError(
      `${previous.email} tem ${unsent === 1 ? "uma mudança que não subiu" : `${unsent} mudanças que não subiram`}. Entre nela para enviar, ou saia dela na tela Conta.`
    );
}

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
  if (previous?.kind === "guest")
    localStorage.setItem(GUEST_KEY, JSON.stringify({ guestId: previous.id, accountId: id } satisfies Adoption));
  // O aparelho guarda os dados de uma conta por vez.
  else if (previous && previous.id !== id) await eraseAccount(previous.id);
  setSession({ kind: "user", id, name, email });
  const space = await openSpace();
  // Recarregar a volta do Google não pode criar os rótulos de novo.
  if (space && isNew && previous?.kind !== "guest" && previous?.id !== id)
    void addStarterTags(space).catch(() => undefined);
}

export async function signIn(email: string, password: string) {
  await checkPrevious(email);
  await enter(await auth.signIn(email, password), false);
}

export async function signUp(name: string, email: string, password: string) {
  await checkPrevious(email);
  await enter(await auth.signUp(name, email, password), true);
}

/** Leva ao Google. A conta escolhida só é conhecida na volta, em `finishGoogle`. */
export async function startGoogle() {
  location.assign(await auth.googleUrl());
}

let finishing: Promise<void> | undefined;

/** A volta do Google: o cookie já é o da conta escolhida, e falta abrir os dados dela neste aparelho. */
export function finishGoogle(isNew: boolean) {
  finishing ??= (async () => {
    const user = await auth.currentUser();
    if (!user) throw new AuthError(googleProblem(""));
    try {
      await checkPrevious(user.email);
    } catch (error) {
      // A conta recusada não fica aberta por trás da que está no aparelho.
      await auth.signOut();
      throw error;
    }
    await enter(user, isNew);
  })().finally(() => {
    finishing = undefined;
  });
  return finishing;
}

/** Fecha e apaga tudo o que é da conta neste aparelho. */
async function forget() {
  const session = sessionStore.state;
  await closeSpace();
  if (session) await eraseAccount(session.id);
  setSession(null);
}

export async function signOut() {
  await auth.signOut();
  await forget();
}

export async function deleteAccount(password?: string) {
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

/** Leva para a conta o que foi lançado sem conta. Só apaga a cópia antiga depois que tudo está guardado na nova. */
export async function adoptGuestData(space: Space) {
  if (!pendingAdoption(space.id)) return;
  // Os rótulos da conta precisam ter chegado, para um nome igual não virar dois.
  await synced(space);
  await navigator.locks.request(GUEST_KEY, async () => {
    const guestId = pendingAdoption(space.id);
    const guest = guestId && (await peekDisk(guestId));
    if (!guest) return;
    try {
      await space.import(changesToAdopt(guest, space.collections.tags.toArray));
    } catch {
      toasts.add({
        title: "O que você lançou sem conta ainda não foi para ela",
        description: "Continua guardado neste aparelho. Vamos tentar de novo na próxima vez que você abrir o app.",
      });
      return;
    }
    localStorage.removeItem(GUEST_KEY);
    await eraseSpace(guestId);
    const count = guest.transactions.length;
    if (count > 0)
      toasts.add({
        title: count === 1 ? "Seu lançamento veio para a conta" : `Seus ${count} lançamentos vieram para a conta`,
      });
  });
}
