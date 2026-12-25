import { COMMON_TAGS } from "./common-tags";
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

/** O rótulo comum de um título, exista ou não entre os da pessoa: "Uber" é Transporte. */
export function commonTag(title: string): Omit<Tag, "id"> | undefined {
  const whole = normalize(title);
  const words = whole.split(/[^a-z0-9]+/);
  const name = Object.keys(WORDS).find(
    (key) => key === whole || WORDS[key]!.split(" ").some((word) => words.includes(word))
  );
  return COMMON_TAGS.find((tag) => normalize(tag.name) === name);
}

/** O rótulo que a pessoa já tem para um título nunca escrito antes. */
export function guessTag(title: string, tags: readonly Tag[]): Tag | undefined {
  const name = commonTag(title)?.name;
  return name ? tags.find((tag) => normalize(tag.name) === normalize(name)) : undefined;
}

/** O nome de um rótulo comum que o título pede e a pessoa ainda não tem. */
export function missingTag(title: string, tags: readonly Tag[]): string | null {
  const name = commonTag(title)?.name;
  return name && !guessTag(title, tags) ? name : null;
}
