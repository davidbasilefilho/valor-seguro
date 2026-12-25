import { Toggle as TogglePrimitive } from "@base-ui/react/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@base-ui/react/toggle-group";
import { cn } from "cn";

/** Escolha única entre poucas opções, todas à vista. A marca desliza até a escolhida. */
function ToggleGroup<Value extends string>({
  label,
  value,
  options,
  onChange,
  className,
}: {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string }[];
  onChange: (value: Value) => void;
  className?: string;
}) {
  const index = options.findIndex((option) => option.value === value);
  return (
    <ToggleGroupPrimitive
      data-slot="toggle-group"
      aria-label={label}
      value={[value]}
      onValueChange={(next: string[]) => {
        if (next[0]) onChange(next[0] as Value);
      }}
      className={cn("relative isolate inline-grid auto-cols-fr grid-flow-col rounded-md bg-muted p-1", className)}>
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 -z-10 rounded-sm bg-card shadow-xs transition-transform duration-200 ease-(--suave) dark:bg-input"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${index * 100}%)` }}
      />
      {options.map((option) => (
        <TogglePrimitive
          key={option.value}
          value={option.value}
          className="h-11 rounded-sm px-3.5 text-sm whitespace-nowrap text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-pressed:font-semibold data-pressed:text-foreground md:h-9">
          {option.label}
        </TogglePrimitive>
      ))}
    </ToggleGroupPrimitive>
  );
}

export { ToggleGroup };
