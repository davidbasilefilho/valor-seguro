import type { AnyFieldApi } from "@tanstack/react-form";
import { cn } from "cn";
import { useId, useRef, useState } from "react";

import { CalendarButton } from "../components/ui/calendar";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { makeDay } from "../domain/dates";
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

const written = (day: string) => (day ? day.split("-").toReversed().join("/") : "");

/**
 * Um dia escrito como em português, 24/12/2026, qualquer que seja o idioma do navegador. O valor do campo é
 * `AAAA-MM-DD`.
 */
export function DateField({ field, label, hint, className, today }: Props & { today: string }) {
  const value = field.state.value as string;
  // O que foi digitado só vale enquanto o campo não mudar por outro caminho, como o calendário.
  const [typed, setTyped] = useState({ text: written(value), value });
  return (
    <Frame field={field} label={label} hint={hint} className={className}>
      {(control) => (
        <div className="relative">
          <Input
            {...control}
            inputMode="numeric"
            autoComplete="off"
            placeholder="dd/mm/aaaa"
            value={typed.value === value ? typed.text : written(value)}
            onChange={({ target, nativeEvent }) => {
              const digits = target.value.replace(/\D/g, "").slice(0, 8);
              const adding = !(nativeEvent as InputEvent).inputType?.startsWith("delete");
              const text = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join("/");
              const slash = adding && (digits.length === 2 || digits.length === 4) ? "/" : "";
              const [day, month, year] = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].map(Number);
              const next = (digits.length === 8 && makeDay(year!, month!, day!)) || "";
              setTyped({ text: text + slash, value: next });
              field.handleChange(next);
            }}
            className="pr-12 valores"
          />
          <span className="absolute inset-y-0 right-0.5 grid place-items-center">
            <CalendarButton value={value} today={today} onPick={field.handleChange} />
          </span>
        </div>
      )}
    </Frame>
  );
}
