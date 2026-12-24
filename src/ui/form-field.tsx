import type { AnyFieldApi } from "@tanstack/react-form";
import { cn } from "cn";
import { useId } from "react";

import { Input } from "../components/ui/input";

type Props = Omit<React.ComponentProps<"input">, "value" | "onChange" | "onBlur" | "name"> & {
  field: AnyFieldApi;
  label: string;
  hint?: string;
};

/** O primeiro erro do campo, só depois de a pessoa tentar enviar ou mexer nele. */
export const errorOf = ({ state }: AnyFieldApi) =>
  state.meta.isTouched && !state.meta.isValid ? String(state.meta.errors[0]) : null;

export function FormField({ field, label, hint, className, ...input }: Props) {
  const id = useId();
  const error = errorOf(field);
  return (
    <div className={cn("grid gap-1.5", className)}>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
      </label>
      <Input
        {...input}
        id={id}
        name={field.name}
        value={field.state.value as string}
        onChange={(event) => field.handleChange(event.target.value)}
        aria-invalid={error !== null}
        aria-describedby={`${id}-ajuda`}
      />
      <p
        id={`${id}-ajuda`}
        className={cn("text-sm empty:hidden", error ? "text-destructive" : "text-muted-foreground")}>
        {error ?? hint}
      </p>
    </div>
  );
}
