import { cn } from "cn";

export function Section({
  title,
  aside,
  className,
  children,
}: {
  title: string;
  aside?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={cn("min-w-0", className)}>
      <div className="mb-3 flex min-h-10 flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <h2 className="text-lg titulo">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

export const PageTitle = ({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) => (
  <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
    <div>
      <h1 className="text-3xl titulo">{title}</h1>
      <p className="mt-1 max-w-prose text-muted-foreground empty:hidden">{children}</p>
    </div>
    {action}
  </div>
);
