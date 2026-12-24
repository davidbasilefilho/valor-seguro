import { Link } from "@tanstack/react-router";

import { buttonClass } from "../components/ui/button";
import { Brand } from "../ui/brand";

export function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-start justify-center gap-5 px-6">
      <Brand />
      <h1 className="text-3xl titulo">Esta página não existe</h1>
      <p className="text-muted-foreground">O endereço pode ter mudado. Seus lançamentos continuam no painel.</p>
      <Link to="/painel" className={buttonClass({ size: "lg", className: "px-5" })}>
        Abrir o painel
      </Link>
    </main>
  );
}
