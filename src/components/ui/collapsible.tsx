import { Collapsible as CollapsiblePrimitive } from "@base-ui/react/collapsible";
import { IconChevronDown } from "@tabler/icons-react";
import { cn } from "cn";

import { buttonClass } from "./button";

/** Um detalhe que abre embaixo do próprio título. */
function Collapsible({ title, className, children }: { title: string; className?: string; children: React.ReactNode }) {
  return (
    <CollapsiblePrimitive.Root data-slot="collapsible" className={cn("grid justify-items-start", className)}>
      <CollapsiblePrimitive.Trigger
        className={buttonClass({
          variant: "ghost",
          size: "sm",
          className: "group -ml-3 text-muted-foreground hover:text-foreground",
        })}>
        {title}
        <IconChevronDown aria-hidden className="transition-transform duration-200 group-data-panel-open:rotate-180" />
      </CollapsiblePrimitive.Trigger>
      <CollapsiblePrimitive.Panel
        keepMounted
        className="w-full transition-opacity duration-200 data-ending-style:opacity-0 data-starting-style:opacity-0">
        {children}
      </CollapsiblePrimitive.Panel>
    </CollapsiblePrimitive.Root>
  );
}

export { Collapsible };
