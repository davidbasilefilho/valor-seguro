import { IconArrowDownLeft, IconArrowUpRight, IconGauge } from "@tabler/icons-react";
import { Link } from "@tanstack/react-router";

import { Button, buttonClass } from "../components/ui/button";
import { useTags, useToday } from "../data/hooks";
import { parseQuickEntry } from "../domain/quick-entry";
import { EntryParts } from "../ui/entry-parts";
import { Phrase } from "../ui/phrase";
import { Section } from "../ui/section";
import { Texture } from "../ui/texture";
import { focusQuickEntry } from "./quick-entry-bar";
import { newTransaction, quickText } from "./stores";

const EXAMPLES = ["Mercado R$ 84,90 ontem #mercado", "Salário R$ 4.200,00 dia 5 #salário"];

/** O painel de quem ainda não anotou nada: os primeiros passos, no lugar de um mês de zeros. */
export function Welcome() {
  const tags = useTags();
  const today = useToday();
  return (
    <div className="grid gap-10">
      <section className="relative isolate chegar overflow-hidden rounded-lg bg-faixa p-6 text-faixa-texto md:p-10">
        <Texture className="opacity-15" />
        <h1 className="max-w-[20ch] text-3xl titulo md:text-4xl">Vamos ver para onde vai o seu dinheiro</h1>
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
      </section>
      <Section title="Ou escreva numa frase, no campo lá em cima">
        <p className="-mt-2 mb-4 max-w-prose text-muted-foreground">
          O app separa as partes sozinho. O dia e o rótulo são opcionais; o rótulo começa com # e junta gastos
          parecidos.
        </p>
        <ul className="grid gap-4 lg:grid-cols-2">
          {EXAMPLES.map((example, index) => {
            const entry = parseQuickEntry(example, { today, tags, history: [] });
            return (
              <li
                key={example}
                className="grid chegar gap-4 rounded-lg border bg-card p-5"
                style={{ "--ordem": index + 1 } as React.CSSProperties}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-lg">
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
                <EntryParts entry={entry} tags={tags} className="md:grid-cols-2" />
              </li>
            );
          })}
        </ul>
      </Section>
    </div>
  );
}
