/** O mínimo de navegador que o espaço da pessoa usa: eventos de rede e de visibilidade, e a trava entre abas. */
const target = new EventTarget();
const events = {
  addEventListener: target.addEventListener.bind(target),
  removeEventListener: target.removeEventListener.bind(target),
  dispatchEvent: target.dispatchEvent.bind(target),
};
Object.assign(globalThis, events, {
  window: globalThis,
  document: { ...events, visibilityState: "visible" },
});

type Waiting = { run: () => void };
/** Quem tem cada trava é o primeiro da fila, como no navegador. */
const queues = new Map<string, Waiting[]>();
Object.defineProperty(navigator, "onLine", { value: true, configurable: true });
Object.defineProperty(navigator, "locks", {
  configurable: true,
  value: {
    request: async (name: string, ...rest: [() => unknown] | [{ signal?: AbortSignal }, () => unknown]) => {
      const work = rest.at(-1) as () => unknown;
      const { signal } = rest.length === 2 ? rest[0] : {};
      const queue = queues.get(name) ?? [];
      queues.set(name, queue);
      await new Promise<void>((resolve, reject) => {
        const request = { run: resolve };
        queue.push(request);
        if (queue[0] === request) return resolve();
        signal?.addEventListener("abort", () => {
          const index = queue.indexOf(request);
          if (index > 0) queue.splice(index, 1);
          reject(signal.reason);
        });
      });
      try {
        return await work();
      } finally {
        queue.shift();
        queue[0]?.run();
      }
    },
  },
});
