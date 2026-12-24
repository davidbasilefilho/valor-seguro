import { cn } from "cn";

const LINES = 14;
const WIDTH = 1200;
const HEIGHT = 240;

/** Feixe de ondas que se cruzam: o fundo de segurança impresso atrás dos números da cédula. */
const PATHS = Array.from({ length: LINES }, (_, line) => {
  const phase = (line / LINES) * Math.PI;
  const points = Array.from({ length: 181 }, (_unused, step) => {
    const x = (step / 180) * WIDTH;
    const swell = Math.sin((x / WIDTH) * Math.PI * 2 + 0.6) * 0.5 + 0.5;
    const y = HEIGHT / 2 + Math.sin((x / WIDTH) * Math.PI * 7 + phase * 2) * (HEIGHT * 0.12 + HEIGHT * 0.34 * swell);
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  return `M${points.join("L")}`;
}).join("");

export function Waves({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="none"
      fill="none"
      className={cn("pointer-events-none text-primary", className)}>
      <path d={PATHS} stroke="currentColor" vectorEffect="non-scaling-stroke" strokeWidth={0.7} />
    </svg>
  );
}
