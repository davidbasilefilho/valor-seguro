import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

/** Um cache compartilhado e o worker de uma versão, com a rede de mentira. */
const stores = new Map<string, Map<string, string>>();
const caches = {
  open: async (name: string) => {
    const store = stores.get(name) ?? new Map<string, string>();
    stores.set(name, store);
    return {
      match: async (key: string) => (store.has(key) ? new Response(store.get(key)) : undefined),
      put: async (key: string, response: Response) => void store.set(key, await response.text()),
    };
  },
  match: async (key: string) => {
    const found = [...stores.values()].find((store) => store.has(key));
    return found && new Response(found.get(key));
  },
  keys: async () => [...stores.keys()],
  delete: async (name: string) => stores.delete(name),
};

type Listener = (event: object) => void;
function worker(version: string, files: Record<string, string>) {
  const listeners = new Map<string, Listener>();
  const source = readFileSync("public/sw.js", "utf8")
    .replace('const VERSION = "dev"', `const VERSION = "${version}"`)
    .replace("const FILES = []", `const FILES = ${JSON.stringify(Object.keys(files))}`);
  const self = {
    addEventListener: (name: string, listener: Listener) => listeners.set(name, listener),
    skipWaiting: () => {},
    clients: { claim: () => {} },
  };
  const network = async (input: string | { url: string }) => {
    const path = typeof input === "string" ? input : new URL(input.url).pathname;
    return path in files ? new Response(files[path]) : new Response("não existe", { status: 404 });
  };
  // oxlint-disable-next-line typescript/no-implied-eval
  new Function("self", "caches", "fetch", "location", source)(self, caches, network, { origin: "https://app" });
  const run = async (name: string) => {
    let done: Promise<unknown> = Promise.resolve();
    listeners.get(name)!({ waitUntil: (work: Promise<unknown>) => (done = work) });
    await done;
  };
  return {
    update: async () => {
      await run("install");
      await run("activate");
    },
    get: async (path: string, mode = "no-cors") => {
      let answer: Promise<Response> | undefined;
      listeners.get("fetch")!({
        request: { url: `https://app${path}`, method: "GET", mode },
        respondWith: (response: Promise<Response>) => (answer = response),
      });
      return (await answer)?.text();
    },
  };
}

test("depois de atualizar, cada aba acha os arquivos da sua versão", async () => {
  // Nomes fora de ordem de propósito: quem conta é a ordem de criação.
  await worker("z", { "/_shell": "app 1", "/boot.js": "boot 1", "/assets/a-1.js": "a1" }).update();
  await worker("a", { "/_shell": "app 2", "/boot.js": "boot 2", "/assets/a-2.js": "a2" }).update();
  const current = worker("m", { "/_shell": "app 3", "/boot.js": "boot 3", "/assets/a-3.js": "a3" });
  await current.update();
  expect(await caches.keys()).toEqual(["valor-seguro-a", "valor-seguro-m"]);
  expect(await current.get("/boot.js")).toBe("boot 3");
  expect(await current.get("/painel", "navigate")).toBe("app 3");
  // Uma aba aberta antes da atualização pede um pedaço que a rede já não tem.
  expect(await current.get("/assets/a-2.js")).toBe("a2");
  expect(await current.get("/api/auth/x")).toBeUndefined();
});
