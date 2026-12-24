/** O mínimo de navegador que a fila do TanStack DB procura: eventos de rede e de visibilidade, e a trava entre abas. */
const target = new EventTarget();
const events = {
  addEventListener: target.addEventListener.bind(target),
  removeEventListener: target.removeEventListener.bind(target),
};
Object.assign(globalThis, events, {
  window: globalThis,
  document: { ...events, visibilityState: "visible" },
});

const held = new Set<string>();
Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
Object.defineProperty(navigator, "locks", {
  configurable: true,
  value: {
    request: async (name: string, options: unknown, run: (lock: object | null) => unknown) => {
      const { ifAvailable } = options as { ifAvailable?: boolean };
      if (held.has(name)) return ifAvailable ? run(null) : new Promise(() => {});
      held.add(name);
      try {
        return await run({ name });
      } finally {
        held.delete(name);
      }
    },
  },
});
