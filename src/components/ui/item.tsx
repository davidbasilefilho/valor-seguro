import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cn } from "cn";

/** Uma linha de lista que abre alguma coisa. A mesma classe serve às linhas que são links. */
const itemClass =
  "flex min-h-14 w-full items-center gap-4 rounded-md px-3 py-2 text-left transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:bg-foreground/10";

function Item({ className, ...props }: ButtonPrimitive.Props) {
  return <ButtonPrimitive data-slot="item" className={cn(itemClass, className)} {...props} />;
}

export { Item, itemClass };
