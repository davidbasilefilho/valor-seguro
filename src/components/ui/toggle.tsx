import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { cn } from "cn";

/** Um botão que fica ligado, como um rótulo escolhido. */
function Toggle({ className, ...props }: TogglePrimitive.Props) {
  return (
    <TogglePrimitive
      data-slot="toggle"
      className={cn(
        "inline-flex h-11 shrink-0 items-center gap-1.5 rounded-md border border-input px-3 text-sm whitespace-nowrap transition-[background-color,border-color,scale] duration-150 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.97] data-pressed:border-primary data-pressed:bg-primary/12 data-pressed:font-medium md:h-9",
        className
      )}
      {...props}
    />
  );
}

export { Toggle };
