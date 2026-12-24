import { cn } from "cn";

/** A marca: a roseta reduzida a três voltas, legível em 16 px. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      className={cn("size-7", className)}>
      <ellipse cx="16" cy="16" rx="14" ry="6.2" />
      <ellipse cx="16" cy="16" rx="14" ry="6.2" transform="rotate(60 16 16)" />
      <ellipse cx="16" cy="16" rx="14" ry="6.2" transform="rotate(120 16 16)" />
    </svg>
  );
}

export const Brand = ({ className }: { className?: string }) => (
  <span className={cn("flex items-center gap-2.5 text-primary", className)}>
    <BrandMark />
    <span className="text-[1.05rem] titulo text-foreground">Valor Seguro</span>
  </span>
);
