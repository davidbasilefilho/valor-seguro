import { cn } from "cn";

/** A marca: um V que guarda uma moeda. Também se lê como uma pessoa de braços abertos. */
export function BrandMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 32 32" className={cn("size-7", className)}>
      <path
        d="M4.5 9.5 16 27 27.5 9.5"
        fill="none"
        stroke="currentColor"
        strokeWidth={5.5}
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <circle cx="16" cy="8" r="4.6" fill="var(--moeda)" />
    </svg>
  );
}

export const Brand = ({ className }: { className?: string }) => (
  <span className={cn("flex items-center gap-2.5 text-primary", className)}>
    <BrandMark />
    <span className="text-[1.05rem] titulo text-foreground">Valor Seguro</span>
  </span>
);
