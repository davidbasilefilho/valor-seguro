import { Button } from "../components/ui/button";
import { PageBody, PageTitle } from "../ui/section";

/** O que aparece no lugar de uma tela que falhou. */
export function Failure() {
  return (
    <>
      <PageTitle title="Esta tela falhou">
        Seus lançamentos continuam guardados. Abrir de novo costuma resolver.
      </PageTitle>
      <PageBody>
        <Button onClick={() => location.assign("/painel")}>Abrir o painel</Button>
      </PageBody>
    </>
  );
}
