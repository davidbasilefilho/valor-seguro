import { Toggle } from "@base-ui/react/toggle";
import { ToggleGroup as Base } from "@base-ui/react/toggle-group";
import { cn } from "cn";

/** Escolha única entre poucas opções, todas à vista. */
export function Choice<Value extends string>({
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
  return (
    <Base
      aria-label={label}
      value={[value]}
      onValueChange={(next: string[]) => {
        if (next[0]) onChange(next[0] as Value);
      }}
      className={cn("inline-flex rounded-md bg-muted p-1", className)}>
      {options.map((option) => (
        <Toggle
          key={option.value}
          value={option.value}
          className="h-9 flex-1 rounded-sm px-3.5 text-sm whitespace-nowrap text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 data-pressed:bg-card data-pressed:font-semibold data-pressed:text-foreground data-pressed:shadow-xs dark:data-pressed:bg-input">
          {option.label}
        </Toggle>
      ))}
    </Base>
  );
}
