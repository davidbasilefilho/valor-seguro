import { IconArrowDownLeft, IconArrowUpRight, IconGauge } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";

import { Button, buttonClass } from "../components/ui/button";
import { useTags, useToday } from "../data/hooks";
import { parseQuickEntry } from "../domain/quick-entry";
import { EntryParts } from "../ui/entry-parts";
import { Phrase } from "../ui/phrase";
import { Band, PageBody, Section } from "../ui/section";
import { focusQuickEntry } from "./quick-entry-bar";
import { newTransaction, quickText } from "./stores";

const EXAMPLES = ["Mercado R$ 84,90 ontem #mercado", "Salário R$ 4.200,00 dia 5 #salário"];

/** O painel de quem ainda não anotou nada: os primeiros passos, no lugar de um mês de zeros. */
export function Welcome() {
  const tags = useTags();
  const today = useToday();
  return (
    <>
      <Band className="chegar pt-6 pb-10 md:pt-10 md:pb-14">
        <h1 className="max-w-[20ch] text-3xl titulo md:text-5xl">Vamos ver para onde vai o seu dinheiro</h1>
        <p className="mt-3 max-w-[50ch] text-faixa-texto/85">
          Comece com o que você lembra: um gasto de hoje ou o que recebeu este mês. O painel se monta a partir daí.
        </p>
        <div className="mt-7 flex flex-wrap gap-3">
          <Button variant="faixaForte" size="lg" onClick={() => newTransaction("expense")}>
            <IconArrowUpRight aria-hidden className="size-5" />
            Anotar um gasto
          </Button>
          <Button variant="faixa" size="lg" onClick={() => newTransaction("income")}>
            <IconArrowDownLeft aria-hidden className="size-5" />
            Anotar uma entrada
          </Button>
          <Link to="/orcamentos" className={buttonClass({ variant: "faixa", size: "lg" })}>
            <IconGauge aria-hidden className="size-5" />
            Definir um limite
          </Link>
        </div>
      </Band>
      <PageBody>
        <Section title="Ou escreva numa frase, no campo lá em cima">
          <p className="-mt-2 mb-4 max-w-prose text-muted-foreground">
            O app separa as partes sozinho. O dia e o rótulo são opcionais; o rótulo começa com # e junta gastos
            parecidos.
          </p>
          <ul className="border-t">
            {EXAMPLES.map((example, index) => {
              const entry = parseQuickEntry(example, { today, tags, history: [] });
              return (
                <li
                  key={example}
                  className="grid chegar items-center gap-x-10 gap-y-4 border-b py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
                  style={{ "--ordem": index + 1 } as React.CSSProperties}>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xl">
                      <span className="sr-only">Exemplo: </span>
                      <Phrase text={example} entry={entry} tags={tags} />
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        quickText.setState(() => example);
                        focusQuickEntry();
                      }}>
                      Usar este exemplo
                    </Button>
                  </div>
                  <EntryParts entry={entry} tags={tags} />
                </li>
              );
            })}
          </ul>
        </Section>
      </PageBody>
    </>
  );
}
