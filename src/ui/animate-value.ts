type Options = { duration: number; onUpdate: (value: number) => void };

/**
 * Leva um número de `from` a `to` e devolve como parar. O Motion só é baixado na primeira animação, então nada na
 * abertura do app espera por ele; com movimento reduzido, vai direto ao fim.
 */
export function animateValue(from: number, to: number, { duration, onUpdate }: Options) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    onUpdate(to);
    return () => {};
  }
  let stopped = false;
  let stop = () => {};
  const start = async () => {
    try {
      const { animate } = await import("motion");
      if (stopped) return;
      const controls = animate(from, to, { duration, ease: [0.2, 0, 0, 1], onUpdate });
      stop = () => controls.stop();
    } catch {
      // Sem rede para baixar a animação, vale o resultado.
      onUpdate(to);
    }
  };
  void start();
  return () => {
    stopped = true;
    stop();
  };
}
