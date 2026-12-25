import { Button } from "../components/ui/button";
import { PageTitle } from "../ui/section";

/** O que aparece no lugar de uma tela que falhou. */
export function Failure() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <PageTitle title="Esta tela falhou">
        Seus lançamentos continuam guardados. Abrir de novo costuma resolver.
      </PageTitle>
      <Button className="px-4" onClick={() => location.assign("/painel")}>
        Abrir o painel
      </Button>
    </div>
  );
}
