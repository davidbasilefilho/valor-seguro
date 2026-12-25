import type { Icon } from "@tabler/icons-react";

import { Texture } from "./texture";

/** Uma tela sem nada ainda: diz para que ela serve e oferece o primeiro passo. */
export function EmptyState({
  icon: Glyph,
  title,
  children,
  action,
}: {
  icon: Icon;
  title: string;
  children: React.ReactNode;
  action: React.ReactNode;
}) {
  return (
    <div className="relative isolate grid justify-items-start gap-2 overflow-hidden rounded-lg border bg-card p-6 md:p-10">
      <Texture className="text-primary opacity-30" />
      <span className="mb-2 grid size-12 place-items-center rounded-md bg-primary/12 text-primary">
        <Glyph aria-hidden className="size-6" stroke={1.7} />
      </span>
      <p className="text-xl titulo">{title}</p>
      <p className="max-w-[46ch] text-muted-foreground">{children}</p>
      <div className="mt-4 flex flex-wrap gap-2">{action}</div>
    </div>
  );
}
