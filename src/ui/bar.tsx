import { cn } from "cn";

/** Uma parte de um todo. Cresce ao aparecer e desliza quando o número muda. */
export const Bar = ({ share, color, className }: { share: number; color: string; className?: string }) => (
  <span aria-hidden className={cn("block h-2 overflow-hidden rounded-full bg-foreground/8", className)}>
    <span
      className="block h-full rounded-full transition-transform duration-500 ease-(--suave) starting:-translate-x-full"
      style={{ background: color, transform: `translateX(${(Math.min(1, share) - 1) * 100}%)` }}
    />
  </span>
);
