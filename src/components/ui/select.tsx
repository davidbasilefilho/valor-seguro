import { Select as SelectPrimitive } from "@base-ui/react/select";
import { IconCheck, IconSelector } from "@tabler/icons-react";
import { cn } from "cn";

/** Uma escolha entre muitas. O valor vazio é o primeiro item, que tira o filtro. */
function Select({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: string;
  options: readonly { value: string; label: string; icon?: React.ReactNode }[];
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <SelectPrimitive.Root items={options} value={value} onValueChange={(next) => onChange(next ?? "")}>
      <SelectPrimitive.Trigger
        data-slot="select"
        aria-label={label}
        className={cn(
          "flex h-11 min-w-0 items-center justify-between gap-2 rounded-md border border-input bg-card px-3 text-base transition-[background-color,border-color,box-shadow] duration-150 outline-none hover:bg-muted focus-visible:border-primary focus-visible:ring-1 focus-visible:ring-primary dark:bg-input/30",
          className
        )}>
        <SelectPrimitive.Value className="truncate" />
        <SelectPrimitive.Icon>
          <IconSelector aria-hidden className="size-4 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Positioner alignItemWithTrigger={false} sideOffset={6} align="start" className="z-50">
          <SelectPrimitive.Popup className="max-h-(--available-height) min-w-(--anchor-width) origin-(--transform-origin) overflow-y-auto overscroll-contain rounded-md border bg-popover p-1 text-popover-foreground shadow-lg transition-[scale,opacity] duration-150 ease-(--suave) outline-none data-ending-style:scale-95 data-ending-style:opacity-0 data-starting-style:scale-95 data-starting-style:opacity-0">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                className="flex min-h-11 cursor-default items-center gap-2 rounded-sm py-1 pr-2 pl-3 outline-none select-none data-highlighted:bg-muted md:min-h-9">
                {option.icon}
                <SelectPrimitive.ItemText className="flex-1">{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator>
                  <IconCheck aria-hidden className="size-4" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Popup>
        </SelectPrimitive.Positioner>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

export { Select };
