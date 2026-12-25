/** Espera um tempo, ou menos se a rede voltar antes. */
export const networkOr = (wait: number) =>
  new Promise<void>((resolve) => {
    const done = () => {
      clearTimeout(timer);
      removeEventListener("online", done);
      resolve();
    };
    const timer = setTimeout(done, wait);
    addEventListener("online", done);
  });

/** Quanto esperar antes de cada nova tentativa: 1 s, 2 s, 4 s… até 30 s. */
export const backoff = (attempt: number) => Math.min(1_000 * 2 ** attempt, 30_000);
