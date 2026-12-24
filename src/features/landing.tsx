import { Link, useNavigate } from "@tanstack/react-router";
import { useState, useSyncExternalStore } from "react";

import { Button, buttonClass } from "../components/ui/button";
import { today } from "../domain/dates";
import { parseQuickEntry } from "../domain/quick-entry";
import { sealOf } from "../domain/seal";
import { STARTER_TAGS } from "../domain/starter-tags";
import type { Kind, Tag } from "../domain/types";
import { Brand } from "../ui/brand";
import { Rosette } from "../ui/rosette";
import { Waves } from "../ui/waves";
import { draftOf } from "./draft";
import { EntryPreview } from "./entry-preview";

/** O que só faz falta depois de a pessoa decidir usar. */
const loadApp = () => Promise.all([import("../data/account"), import("../data/actions"), import("../data/current")]);

/** Os rótulos com que o app começa, para a demonstração entender `#mercado`. */
const TAGS: readonly Tag[] = STARTER_TAGS.map((tag) => ({ ...tag, id: tag.name }));
const EXAMPLE = "mercado 84,90 ontem #mercado";
const EXAMPLES = [EXAMPLE, "cinema 62 sábado #lazer", "salário 4.200 dia 5 #salário"];

const FACTS = [
  ["Sem conta para começar", "Seus dados ficam no aparelho. Crie uma conta quando quiser usar em mais de um."],
  ["Abre na hora, até sem internet", "O app lê do próprio aparelho e envia o que você lançou quando a conexão volta."],
  ["O mês inteiro numa olhada", "Quanto sobrou, para onde foi e quanto ainda dá por dia em cada orçamento."],
] as const;

export function Landing() {
  const navigate = useNavigate();
  const [text, setText] = useState(EXAMPLE);
  const [kind, setKind] = useState<Kind | null>(null);
  // A página é feita na publicação: a data de verdade só existe no navegador.
  const day = useSyncExternalStore(
    () => () => {},
    today,
    () => "2026-01-02"
  );
  const parsed = parseQuickEntry(text, { today: day, tags: TAGS, history: [] });
  const entry = { ...parsed, kind: kind ?? parsed.kind };
  const tag = TAGS.find((item) => entry.tagIds.includes(item.id)) ?? null;
  const seal = sealOf([{ tag, cents: entry.amountCents ?? 0 }], text.length);

  const start = async () => {
    const [{ startAsGuest }, { addTransaction }, { spaceStore }] = await loadApp();
    await startAsGuest();
    const space = spaceStore.state;
    // O exemplo intocado não é um gasto da pessoa.
    if (space && entry.amountCents !== null && !EXAMPLES.includes(text)) {
      const { tagIds, ...draft } = draftOf(entry, TAGS);
      addTransaction(space, { ...draft, tagIds: [], newTags: [...tagIds, ...draft.newTags] });
    }
    await navigate({ to: "/painel" });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-18 w-full max-w-6xl items-center justify-between px-5 md:px-8">
        <Brand />
        <Link to="/entrar" className={buttonClass({ variant: "ghost", className: "px-4" })}>
          Entrar
        </Link>
      </header>
      <main className="flex flex-1 flex-col">
        <div className="relative isolate overflow-hidden border-y bg-cedula">
          <Waves className="absolute inset-0 -z-10 size-full opacity-25" />
          <Rosette
            {...seal}
            className="absolute -top-28 -right-32 -z-10 w-96 opacity-30 md:top-1/2 md:right-[max(2rem,calc(50vw-36rem))] md:w-120 md:-translate-y-1/2 md:opacity-100"
          />
          <div className="mx-auto w-full max-w-6xl px-5 py-16 md:px-8 md:py-24">
            <h1 className="max-w-xl text-[clamp(2.4rem,6.5vw,4.5rem)] leading-[1.02] titulo">
              Seus gastos, anotados numa frase
            </h1>
            {/* O foco só adianta o download do app. */}
            {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
            <form
              className="mt-10 max-w-xl"
              onFocus={() => void loadApp()}
              onSubmit={(event) => {
                event.preventDefault();
                void start();
              }}>
              <label htmlFor="experimente" className="text-muted-foreground">
                Escreva um gasto seu. É assim que se usa o app inteiro.
              </label>
              <input
                id="experimente"
                value={text}
                maxLength={200}
                autoComplete="off"
                autoCapitalize="none"
                onChange={(event) => {
                  setText(event.target.value);
                  setKind(null);
                }}
                className="mt-2 h-15 w-full rounded-md border-2 border-foreground bg-card px-4 text-xl transition-shadow outline-none focus:shadow-[0_0_0_4px_var(--realce)]"
              />
              <div className="mt-3 flex min-h-21 items-start rounded-md bg-card/85 p-3 md:min-h-14">
                <EntryPreview
                  entry={entry}
                  tags={TAGS}
                  onFlip={() => setKind(entry.kind === "income" ? "expense" : "income")}
                />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                {EXAMPLES.map((example) => (
                  <button
                    key={example}
                    type="button"
                    onClick={() => {
                      setText(example);
                      setKind(null);
                    }}
                    className="h-9 rounded-md px-2.5 text-sm underline decoration-foreground/30 underline-offset-4 outline-none hover:bg-foreground/5 focus-visible:ring-3 focus-visible:ring-ring/50">
                    {example}
                  </button>
                ))}
              </div>
              <Button type="submit" size="lg" className="mt-7 h-14 px-7 text-lg">
                Começar a usar
              </Button>
            </form>
          </div>
        </div>
        <ul className="mx-auto grid w-full max-w-6xl gap-x-12 gap-y-8 px-5 py-12 md:grid-cols-3 md:px-8">
          {FACTS.map(([title, body]) => (
            <li key={title}>
              <h2 className="text-lg titulo">{title}</h2>
              <p className="mt-1.5 text-muted-foreground">{body}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
