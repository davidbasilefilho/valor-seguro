import { normalize } from "./text";
import type { Kind, Tag } from "./types";

/** Palavras que já dizem o rótulo, para a primeira vez que a pessoa escreve uma coisa. Sem acento. */
const WORDS: Readonly<Record<string, string>> = {
  mercado: "mercado supermercado feira hortifruti acougue padaria atacado sacolao",
  casa: "aluguel condominio luz energia agua gas internet iptu faxina",
  transporte: "uber taxi onibus metro trem gasolina etanol combustivel estacionamento pedagio passagem bilhete",
  lazer: "cinema teatro show netflix spotify streaming viagem ingresso",
  saude: "farmacia remedio medico dentista consulta exame academia psicologa psicologo",
  restaurantes: "restaurante almoco jantar lanche ifood pizza hamburguer cafe sorvete bar",
  salario: "salario",
};

/** Para sugerir primeiro o rótulo que o título já diz, e por último o de entrada num gasto, ou o contrário. */
export function rankTags(tags: readonly Tag[], title: string, kind: Kind, incomeOnly: ReadonlySet<string>): Tag[] {
  const guess = guessTag(title, tags)?.id;
  const rank = ({ id }: Tag) => (id === guess ? 0 : incomeOnly.has(id) === (kind === "income") ? 1 : 2);
  return tags.toSorted((a, b) => rank(a) - rank(b));
}

/** O rótulo de um título nunca escrito antes, se a pessoa ainda tiver o rótulo com que começou. */
export function guessTag(title: string, tags: readonly Tag[]): Tag | undefined {
  const words = normalize(title).split(/[^a-z0-9]+/);
  const name = Object.keys(WORDS).find((key) => WORDS[key]!.split(" ").some((word) => words.includes(word)));
  return name ? tags.find((tag) => normalize(tag.name) === name) : undefined;
}
