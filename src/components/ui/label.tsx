import { cn } from "cn";

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    // Quem usa passa o `htmlFor`.
    // oxlint-disable-next-line jsx-a11y/label-has-associated-control
    <label data-slot="label" className={cn("text-sm font-medium", className)} {...props} />
  );
}

export { Label };
