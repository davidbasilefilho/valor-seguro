import { useToday } from "../data/hooks";
import { parseQuickEntry } from "../domain/quick-entry";
import { EntryParts } from "../ui/entry-parts";
import { Phrase } from "../ui/phrase";
import { Band, PageBody, Section } from "../ui/section";
import { SAMPLE_TAGS } from "./sample";

const EXAMPLES = ["Mercado R$ 84,90 ontem #mercado", "Salário R$ 4.200,00 dia 5 #salário"];

/** O painel de quem ainda não anotou nada. O primeiro passo é o campo logo acima; aqui, o que escrever nele. */
export function Welcome() {
  const today = useToday();
  return (
    <>
      <Band className="chegar pt-6 pb-10 md:pt-10 md:pb-14">
        <h1 className="max-w-[20ch] text-3xl titulo md:text-5xl">Vamos ver para onde vai o seu dinheiro</h1>
        <p className="mt-3 max-w-[50ch] text-lg text-faixa-texto/85">
          Escreva no campo acima o que você lembra: um gasto de hoje ou o que recebeu este mês. O painel se monta a
          partir daí.
        </p>
      </Band>
      <PageBody>
        <Section title="Exemplos do que dá para escrever">
          <p className="-mt-2 mb-4 max-w-prose text-muted-foreground">
            O app separa as partes sozinho. O dia e o rótulo são opcionais; o rótulo começa com # e junta gastos
            parecidos.
          </p>
          <ul className="border-t">
            {EXAMPLES.map((example, index) => {
              const entry = parseQuickEntry(example, { today, tags: SAMPLE_TAGS, history: [] });
              return (
                <li
                  key={example}
                  className="grid chegar items-center gap-x-10 gap-y-4 border-b py-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]"
                  style={{ "--ordem": index + 1 } as React.CSSProperties}>
                  <p className="text-xl">
                    <Phrase text={example} entry={entry} tags={SAMPLE_TAGS} />
                  </p>
                  <EntryParts entry={entry} tags={SAMPLE_TAGS} />
                </li>
              );
            })}
          </ul>
        </Section>
      </PageBody>
    </>
  );
}
