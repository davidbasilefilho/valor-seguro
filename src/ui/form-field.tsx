import type { AnyFieldApi } from "@tanstack/react-form";
import { cn } from "cn";
import { useId, useRef } from "react";

import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { moneyAsTyped } from "../domain/money";

type Props = Omit<React.ComponentProps<"input">, "value" | "onChange" | "onBlur" | "name"> & {
  field: AnyFieldApi;
  label: string;
  hint?: string;
};

/** O primeiro erro do campo, só depois de a pessoa tentar enviar ou mexer nele. */
export const errorOf = ({ state }: AnyFieldApi) =>
  state.meta.isTouched && !state.meta.isValid ? String(state.meta.errors[0]) : null;

/** O nome em cima, o campo no meio e a ajuda ou o erro embaixo, já ligados para leitores de tela. */
function Frame({
  field,
  label,
  hint,
  className,
  children,
}: Pick<Props, "field" | "label" | "hint" | "className"> & {
  children: (
    control: Pick<React.ComponentProps<"input">, "id" | "name" | "aria-invalid" | "aria-describedby">
  ) => React.ReactNode;
}) {
  const id = useId();
  const error = errorOf(field);
  return (
    <div className={cn("grid content-start gap-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, name: field.name, "aria-invalid": error !== null, "aria-describedby": `${id}-ajuda` })}
      <p
        id={`${id}-ajuda`}
        className={cn("text-sm empty:hidden", error ? "text-destructive" : "text-muted-foreground")}>
        {error ?? hint}
      </p>
    </div>
  );
}

export function FormField({ field, label, hint, className, ...input }: Props) {
  return (
    <Frame field={field} label={label} hint={hint} className={className}>
      {(control) => (
        <Input
          {...input}
          {...control}
          value={field.state.value as string}
          onChange={(event) => field.handleChange(event.target.value)}
        />
      )}
    </Frame>
  );
}

/** Um valor em reais, que ganha os pontos de milhar enquanto é digitado. */
export function MoneyField({ field, label, hint, className, large, ...input }: Props & { large?: boolean }) {
  const fromDot = useRef(false);
  return (
    <Frame field={field} label={label} hint={hint} className={className}>
      {(control) => (
        <div className={cn("relative", large && "text-3xl figura")}>
          <span aria-hidden className="absolute inset-y-0 left-3 grid place-items-center text-muted-foreground">
            R$
          </span>
          <Input
            {...input}
            {...control}
            inputMode="decimal"
            autoComplete="off"
            placeholder="0,00"
            value={field.state.value as string}
            onChange={({ target, nativeEvent }) => {
              const { inputType, data } = nativeEvent as InputEvent;
              const typed = inputType === "insertText" ? data : inputType.startsWith("delete") ? "" : null;
              if (typed === "." || typed === ",") fromDot.current = typed === ".";
              const right = target.value.length - (target.selectionStart ?? target.value.length);
              const next = moneyAsTyped(target.value, typed, fromDot.current);
              field.handleChange(next);
              // Os pontos entram à esquerda do cursor: ele fica à mesma distância do fim.
              requestAnimationFrame(() => target.setSelectionRange(next.length - right, next.length - right));
            }}
            className={large ? "h-16 pl-16 text-[length:inherit] md:text-[length:inherit]" : "pl-10"}
          />
        </div>
      )}
    </Frame>
  );
}
