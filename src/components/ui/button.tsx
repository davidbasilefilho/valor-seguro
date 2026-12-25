import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "cn";

const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-transparent bg-clip-padding text-sm font-medium whitespace-nowrap transition-[background-color,border-color,color,opacity,scale] duration-150 outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:not-aria-[haspopup]:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary/85",
        outline: "border-input bg-card hover:bg-muted dark:bg-input/30 dark:hover:bg-input/50",
        ghost: "hover:bg-muted dark:hover:bg-muted/50",
        destructive: "bg-destructive/10 text-destructive hover:bg-destructive/20 dark:bg-destructive/20",
        /** Sobre a faixa petróleo. */
        faixa: "border-faixa-texto/35 text-faixa-texto hover:bg-faixa-texto/15 focus-visible:ring-faixa-texto/50",
        /** Sobre a faixa, sem contorno: o foco é só o anel. */
        faixaLeve:
          "text-faixa-texto hover:bg-faixa-texto/15 focus-visible:border-transparent focus-visible:ring-faixa-foco",
        faixaForte: "bg-faixa-texto text-faixa hover:bg-faixa-texto/85 focus-visible:ring-faixa-texto/50",
        link: "rounded-sm text-primary underline underline-offset-4 hover:decoration-2",
      },
      size: {
        default: "h-11 px-4 md:h-10",
        sm: "h-11 px-3 md:h-9",
        lg: "h-12 px-5 text-base",
        icon: "size-11 md:size-10",
        inline: "h-auto text-[length:inherit]",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

type Variants = VariantProps<typeof buttonVariants>;

/** As classes de um botão para links. Passa pelo `cn`: a variante precisa vencer a base. */
const buttonClass = ({ className, ...variant }: Variants & { className?: string }) =>
  cn(buttonVariants(variant), className);

function Button({ className, variant, size, ...props }: ButtonPrimitive.Props & Variants) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={buttonClass({ variant, size, className: className as string })}
      {...props}
    />
  );
}

export { Button, buttonClass };
