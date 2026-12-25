import { Activity } from "react";

/** Uma tela sem nada ainda: diz para que ela serve, oferece o primeiro passo e mostra como vai ficar. */
export function EmptyState({
  title,
  children,
  action,
  example,
}: {
  title: string;
  children: React.ReactNode;
  action: React.ReactNode;
  example?: React.ReactNode;
}) {
  return (
    <div className="grid items-start gap-x-16 gap-y-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
      <div>
        <p className="text-2xl titulo md:text-3xl">{title}</p>
        <p className="mt-3 max-w-[46ch] text-lg text-muted-foreground">{children}</p>
        <div className="mt-6 flex flex-wrap gap-2">{action}</div>
      </div>
      <Activity mode={example ? "visible" : "hidden"}>
        <figure className="min-w-0">
          <figcaption className="mb-2 text-sm font-medium text-muted-foreground">Um exemplo de como fica</figcaption>
          {example}
        </figure>
      </Activity>
    </div>
  );
}
