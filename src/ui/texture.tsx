import { cn } from "cn";
import { useId } from "react";

/** O V da marca repetido em traço fino, como o fundo de uma cédula. Fica atrás de tudo no bloco em que está. */
export function Texture({ className }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={cn("pointer-events-none absolute inset-0 -z-10 size-full", className)}>
      <pattern id={id} width="36" height="14" patternUnits="userSpaceOnUse">
        <path d="M0-7 18 7 36-7M0 0 18 14 36 0M0 7 18 21 36 7" fill="none" stroke="currentColor" strokeWidth="1.2" />
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
