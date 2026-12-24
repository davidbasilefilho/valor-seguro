import { addDays, fromDay, makeDay } from "./dates";
import { formatDecimal, parseMoney } from "./money";
import { normalize } from "./text";
import type { Kind, Tag, Transaction } from "./types";

export type QuickEntry = {
  title: string;
  amountCents: number | null;
  kind: Kind;
  date: string;
  /** Rótulos que já existem, escritos com `#` ou aprendidos do último lançamento igual. */
  tagIds: string[];
  /** Nomes escritos com `#` que ainda não existem. */
  newTags: string[];
  /** Os rótulos vieram do histórico, e não do texto. */
  learned: boolean;
};

type Context = {
  readonly today: string;
  readonly tags: readonly Tag[];
  /** Do mais novo para o mais antigo. */
  readonly history: readonly Transaction[];
};

const WEEKDAYS = ["domingo", "segunda", "terca", "quarta", "quinta", "sexta", "sabado"];
const INCOME_WORDS = /^(salario|recebi|recebimento|reembolso|rendimento|freela|venda)\b/;
// Bordas por espaço: `\b` não enxerga letras acentuadas.
const word = (source: string) => new RegExp(`(?<=^|\\s)(?:${source})(?=\\s|$)`, "iu");

/** Dia mais recente que cai naquele número: "dia 30" em 5 de março é 28 dias atrás só se o mês tiver dia 30. */
function lastDayNumber(day: number, today: string): string | null {
  const now = fromDay(today);
  for (let back = 0; back < 3; back++) {
    const month = new Date(now.getFullYear(), now.getMonth() - back, 1);
    const found = makeDay(month.getFullYear(), month.getMonth() + 1, day);
    if (found && found <= today) return found;
  }
  return null;
}

type DateRule = readonly [RegExp, (match: RegExpExecArray, today: string) => string | null];

const DATE_RULES: readonly DateRule[] = [
  [word("anteontem"), (_, now) => addDays(now, -2)],
  [word("ontem"), (_, now) => addDays(now, -1)],
  [word("hoje"), (_, now) => now],
  [
    word("(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?"),
    ([, day, month, year], now) => {
      const current = Number(now.slice(0, 4));
      if (year) return makeDay(Number(year.length === 2 ? `20${year}` : year), Number(month), Number(day));
      const found = makeDay(current, Number(month), Number(day));
      // "28/12" escrito em janeiro é do ano que acabou.
      return found && found > addDays(now, 31) ? makeDay(current - 1, Number(month), Number(day)) : found;
    },
  ],
  [word("(?:no )?dia (\\d{1,2})"), ([, day], now) => lastDayNumber(Number(day), now)],
  [
    word("(?:n[ao] )?(domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado)(?:-feira)?(?: passad[ao])?"),
    ([, name], now) => {
      const back = (fromDay(now).getDay() - WEEKDAYS.indexOf(normalize(name!)) + 7) % 7 || 7;
      return addDays(now, -back);
    },
  ],
];

const AMOUNT = /(?<=^|\s)([+-])?\s?(r\$\s?)?(\d[\d.]*(?:,\d{1,2})?)(?:\s?reais)?(?=\s|$)/giu;

/** Entre vários números, vale o marcado com R$, depois o que tem centavos, depois o último. */
function findAmount(text: string) {
  const found = [...text.matchAll(AMOUNT)]
    .map((match) => ({ match, cents: parseMoney(match[3]!) }))
    .filter((item) => item.cents !== null);
  const score = ({ match }: (typeof found)[number]) =>
    match[2] || match[1] ? 2 : /[.,]\d{1,2}$/.test(match[3]!) ? 1 : 0;
  return found.reduce<(typeof found)[number] | null>(
    (best, item) => (best === null || score(item) >= score(best) ? item : best),
    null
  );
}

/** Lê um lançamento escrito numa frase: "mercado 84,90 ontem #casa". O que não é valor, data nem rótulo vira o título. */
export function parseQuickEntry(input: string, { today, tags, history }: Context): QuickEntry {
  let text = ` ${input} `;
  const tagIds: string[] = [];
  const newTags: string[] = [];
  text = text.replace(/(?<=\s)#([\p{L}\p{N}_-]+)/gu, (_, name: string) => {
    const wanted = normalize(name.replaceAll("_", " "));
    const tag = tags.find((item) => normalize(item.name) === wanted);
    if (tag) {
      if (!tagIds.includes(tag.id)) tagIds.push(tag.id);
    } else if (!newTags.some((item) => normalize(item) === wanted)) newTags.push(name.replaceAll("_", " "));
    return " ";
  });

  let date = today;
  for (const [pattern, read] of DATE_RULES) {
    const match = pattern.exec(text);
    const day = match && read(match, today);
    if (!match || !day) continue;
    date = day;
    text = `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`;
    break;
  }

  const amount = findAmount(text);
  if (amount) {
    const { match } = amount;
    text = `${text.slice(0, match.index)} ${text.slice(match.index + match[0].length)}`;
  }

  const raw = text.replace(/\s+/g, " ").trim();
  const title = raw.charAt(0).toUpperCase() + raw.slice(1);
  const key = normalize(title);
  const previous = key ? history.find((item) => normalize(item.title) === key) : undefined;
  const learned = tagIds.length + newTags.length === 0 && Boolean(previous?.tagIds.length);
  const known = new Set(tags.map((tag) => tag.id));

  const sign = amount?.match[1];
  const kind: Kind =
    sign === "+"
      ? "income"
      : sign === "-"
        ? "expense"
        : (previous?.kind ?? (INCOME_WORDS.test(key) ? "income" : "expense"));
  return {
    title,
    amountCents: amount?.cents ?? null,
    kind,
    date,
    tagIds: learned ? previous!.tagIds.filter((id) => known.has(id)) : tagIds,
    newTags,
    learned,
  };
}

/** Os lançamentos que mais se repetem, com o último valor, prontos para preencher a frase. */
export function frequentEntries(history: readonly Transaction[], since: string, limit = 4): string[] {
  const groups = new Map<string, { latest: Transaction; count: number }>();
  for (const item of history) {
    if (item.date < since) break;
    const key = normalize(item.title);
    const group = groups.get(key);
    if (group) group.count += 1;
    else groups.set(key, { latest: item, count: 1 });
  }
  return [...groups.values()]
    .filter(({ count }) => count > 1)
    .toSorted((a, b) => b.count - a.count)
    .slice(0, limit)
    .map(({ latest }) => `${latest.title} ${formatDecimal(latest.amountCents)}`);
}

const TAG_AT_END = /#([\p{L}\p{N}_-]*)$/u;

/** Rótulos que completam o `#` que está sendo escrito no fim da frase. */
export function tagCompletions(input: string, tags: readonly Tag[], limit = 5): { tag: Tag; text: string }[] {
  const match = TAG_AT_END.exec(input);
  if (!match) return [];
  const start = normalize(match[1]!.replaceAll("_", " "));
  return tags
    .filter((tag) => normalize(tag.name).startsWith(start))
    .slice(0, limit)
    .map((tag) => ({ tag, text: `${input.slice(0, match.index)}#${tag.name.replaceAll(" ", "_")} ` }));
}
