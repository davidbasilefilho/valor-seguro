import { useSelector } from "@tanstack/react-store";
import { cn } from "cn";
import { useEffect, useRef } from "react";

import { themeStore } from "../data/theme";
import { animateValue } from "./animate-value";

/** Um anel da roseta: `share` é a largura dele, de 0 a 1; `color` é uma variável CSS. */
export type Ring = { color: string; share: number };

export type RosetteShape = {
  rings: readonly Ring[];
  /** Quantas pontas o desenho tem. */
  petals: number;
};

const LINES = 11;
const STEPS = 540;
const TURN = Math.PI * 2;

const ringAt = (shape: RosetteShape, index: number): Ring =>
  shape.rings[index] ?? { color: shape.rings.at(-1)!.color, share: 0 };

/**
 * Guilhochê: em cada anel, um feixe de senoides defasadas dá a volta no centro. Entre dois desenhos as ondas se
 * misturam, e não o número de pontas, porque só com um número inteiro a linha fecha.
 */
function draw(canvas: HTMLCanvasElement, from: RosetteShape, to: RosetteShape, t: number) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const size = canvas.clientWidth;
  const ratio = Math.min(devicePixelRatio, 2);
  if (canvas.width !== Math.round(size * ratio)) canvas.width = canvas.height = Math.round(size * ratio);
  context.setTransform(ratio, 0, 0, ratio, 0, 0);
  context.clearRect(0, 0, size, size);
  context.translate(size / 2, size / 2);
  context.lineWidth = Math.max(0.55, size / 520);
  const style = getComputedStyle(canvas);
  const outer = size / 2 - 1;
  const inner = outer * 0.2;
  const count = Math.max(from.rings.length, to.rings.length);
  let radius = outer;
  for (let index = 0; index < count; index++) {
    const share = ringAt(from, index).share * (1 - t) + ringAt(to, index).share * t;
    const width = (outer - inner) * share;
    const ring = ringAt(t < 0.5 ? from : to, index);
    // O anel de dentro invade um pouco o de fora, como nas chapas gravadas.
    const amplitude = Math.max(0, width * 0.62);
    const middle = radius - width / 2;
    radius -= width;
    if (width < 0.5) continue;
    context.strokeStyle = style.getPropertyValue(ring.color).trim() || style.color;
    context.globalAlpha = 0.8;
    const direction = index % 2 ? -1 : 1;
    for (let line = 0; line < LINES; line++) {
      const phase = (line / LINES) * TURN * direction;
      context.beginPath();
      for (let step = 0; step <= STEPS; step++) {
        const angle = (step / STEPS) * TURN;
        const wave =
          Math.sin((from.petals + index * 2) * angle + phase) * (1 - t) +
          Math.sin((to.petals + index * 2) * angle + phase) * t;
        const r = Math.max(inner * 0.6, Math.min(outer, middle + amplitude * wave));
        const x = r * Math.cos(angle);
        const y = r * Math.sin(angle);
        if (step === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
  }
}

/** A roseta das cédulas, desenhada pelos dados. Muda de forma quando eles mudam. */
export function Rosette({ rings, petals, className }: RosetteShape & { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const shown = useRef<RosetteShape>(null);
  const theme = useSelector(themeStore, (state) => state);
  const key = `${petals}|${rings.map((ring) => `${ring.color}:${ring.share.toFixed(3)}`).join("|")}`;

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    // oxlint-disable-next-line react/exhaustive-effect-dependencies
    const next = { rings, petals };
    const previous = shown.current;
    shown.current = next;
    const paint = () => draw(element, next, next, 1);
    const resize = new ResizeObserver(() => settled && paint());
    const dark = matchMedia("(prefers-color-scheme: dark)");
    dark.addEventListener("change", paint);
    if (!previous) paint();
    // Até a animação começar fica o desenho de antes; medir de novo o trocaria de uma vez.
    let settled = !previous;
    const stop = previous
      ? animateValue(0, 1, {
          duration: 0.7,
          onUpdate: (t) => {
            settled = t === 1;
            draw(element, previous, next, t);
          },
        })
      : undefined;
    resize.observe(element);
    return () => {
      stop?.();
      resize.disconnect();
      dark.removeEventListener("change", paint);
    };
    // `key` resume o desenho: um objeto novo com os mesmos números não o refaz.
    // oxlint-disable-next-line react/exhaustive-deps
  }, [key, theme]);

  return <canvas ref={canvas} aria-hidden className={cn("aspect-square", className)} />;
}
