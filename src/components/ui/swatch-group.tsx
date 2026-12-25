import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { IconCheck } from "@tabler/icons-react";

/** Escolha de uma cor. Cada amostra leva o nome da cor, e a escolhida leva um visto. */
function SwatchGroup<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value;
  options: readonly { value: Value; label: string; color: string }[];
  onChange: (value: Value) => void;
}) {
  return (
    <RadioGroup
      aria-label={label}
      value={value}
      onValueChange={(next) => onChange(next)}
      className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          aria-label={option.label}
          title={option.label}
          className="grid size-11 place-items-center rounded-full transition-[scale] duration-150 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-90 data-checked:ring-2 data-checked:ring-foreground">
          <span
            className="grid size-8 place-items-center rounded-full text-background"
            style={{ background: option.color }}>
            <Radio.Indicator>
              <IconCheck aria-hidden className="size-5" stroke={2.5} />
            </Radio.Indicator>
          </span>
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}

export { SwatchGroup };
