import { cn } from "cn";

import { Texture } from "./texture";

/** Uma parte da página: título, e o conteúdo solto embaixo dele. */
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

/** A faixa petróleo do alto de cada tela, de uma borda à outra da janela. */
export const Band = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div className="relative isolate overflow-hidden bg-faixa text-faixa-texto [view-transition-name:faixa]">
    <Texture className="textura opacity-15" />
    <div className={cn("folha", className)}>{children}</div>
  </div>
);

export const PageTitle = ({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children?: React.ReactNode;
}) => (
  <Band className="flex flex-wrap items-end justify-between gap-x-6 gap-y-5 pt-6 pb-8 md:pt-8 md:pb-10">
    <div>
      <h1 className="text-3xl titulo md:text-5xl">{title}</h1>
      <p className="mt-3 max-w-prose text-faixa-texto/85 empty:hidden">{children}</p>
    </div>
    {action}
  </Band>
);

/** O que vem abaixo da faixa, direto na página. */
export const PageBody = ({ className, children }: { className?: string; children: React.ReactNode }) => (
  <div className={cn("folha py-8 [view-transition-name:conteudo] md:py-10", className)}>{children}</div>
);
