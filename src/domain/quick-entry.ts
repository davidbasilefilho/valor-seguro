import { addDays, fromDay, makeDay } from "./dates";
import { amountProblem, formatDecimal, parseMoney, type AmountProblem } from "./money";
import { commonTag, guessTag, missingTag } from "./tag-words";
import { normalize } from "./text";
import type { Kind, Tag, Transaction } from "./types";

/** Um trecho da frase que virou alguma coisa. Os índices são os da frase como a pessoa escreveu. */
export type Part = { type: "amount" | "date" | "tag"; start: number; end: number; tagId?: string };

export type QuickEntry = {
  title: string;
  amountCents: number | null;
  /** Por que o número escrito não serve de valor; nulo quando serve ou quando não há número. */
  amountProblem: AmountProblem | null;
  kind: Kind;
  date: string;
  /** Rótulos que já existem, escritos com `#` ou aprendidos do último lançamento igual. */
  tagIds: string[];
  /** Nomes escritos com `#`, ou pedidos pelo título, que ainda não existem. */
  newTags: string[];
  /** Os rótulos vieram do histórico ou do título, e não de um `#`. */
  learned: boolean;
  /** Em ordem, o que foi reconhecido, para o campo destacar. */
  parts: Part[];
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
const word = (source: string) => new RegExp(`(?<=^|\\s)(?:${source})[,;.!]?(?=\\s|$)`, "iu");
/** Só valores daqui até o fim da frase. */
const ONLY_AMOUNTS = "(?=(?:\\s+[+-]?(?:r\\$\\s?)?\\d[\\d.,]*(?:\\s?reais)?)*[\\s,;.!]*$)";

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

const WEEKDAY = "domingo|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado";

const DATE_RULES: readonly DateRule[] = [
  [word("depois de amanh[aã]"), (_, now) => addDays(now, 2)],
  [word("amanh[aã]"), (_, now) => addDays(now, 1)],
  [word("anteontem"), (_, now) => addDays(now, -2)],
  [word("ontem"), (_, now) => addDays(now, -1)],
  [word("hoje"), (_, now) => now],
  [
    // "parcela 3/12" é a terceira de doze, e não 3 de dezembro.
    word("(?<!(?:parcela|parc\\.?|presta[cç][aã]o)\\s+)(\\d{1,2})/(\\d{1,2})(?:/(\\d{4}|\\d{2}))?"),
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
    // "segunda parcela" e "quarta avenida" não são dias: sem "na", "feira" ou "passada", o dia só vale no fim da frase.
    word(
      `n[ao] (${WEEKDAY})(?:-feira)?(?: passad[ao])?|(${WEEKDAY})(?:-feira(?: passad[ao])?| passad[ao])|(${WEEKDAY})${ONLY_AMOUNTS}`
    ),
    ([, ...names], now) => {
      const name = names.find(Boolean);
      const back = (fromDay(now).getDay() - WEEKDAYS.indexOf(normalize(name!)) + 7) % 7 || 7;
      return addDays(now, -back);
    },
  ],
];

const AMOUNT =
  /(?<=^|\s)([+-])?\s?(r\$\s?)?(\d[\d.]*(?:,\d{1,2})?)(?:\s?reais)?[,;!]?(?=\s|$)(?!\s(?:kg|g|l|ml|litros?|km|un|h|min)(?:\s|$))/giu;

/** Entre vários números, vale o marcado com R$, depois o que tem centavos, depois o último. "2,5 kg" é quantidade. */
function findAmount(text: string) {
  const found = [...text.matchAll(AMOUNT)]
    .map((match) => ({ match, cents: parseMoney(match[3]!) }))
    .filter((item) => item.cents !== null);
  const score = ({ match }: (typeof found)[number]) =>
    match[2] || match[1] ? 2 : /[.,]\d{2}$/.test(match[3]!) ? 1 : 0;
  return found.reduce<(typeof found)[number] | null>(
    (best, item) => (best === null || score(item) >= score(best) ? item : best),
    null
  );
}

/** O nome de um rótulo como se escreve depois do `#`, com `_` no lugar dos espaços. */
const tagKey = (name: string) => normalize(name.replaceAll("_", " "));

/** Lê um lançamento escrito numa frase: "mercado 84,90 ontem #casa". O que não é valor, data nem rótulo vira o título. */
export function parseQuickEntry(input: string, { today, tags, history }: Context): QuickEntry {
  let text = ` ${input} `;
  const parts: Part[] = [];
  // Cada trecho lido vira espaços do mesmo tamanho, para os índices continuarem valendo.
  const take = (type: Part["type"], index: number, found: string, tagId?: string) => {
    const start = index + found.length - found.trimStart().length;
    const end = index + found.replace(/[,;.!\s]+$/, "").length;
    parts.push({ type, start: start - 1, end: end - 1, tagId });
    text = text.slice(0, index) + " ".repeat(found.length) + text.slice(index + found.length);
  };
  const tagIds: string[] = [];
  const newTags: string[] = [];
  for (const { 1: written = "", index } of text.matchAll(/(?<=\s)#(\S+)/gu)) {
    // Um rótulo que existe pode ter símbolos no nome, como "Água/Luz"; um novo vai só até o primeiro símbolo.
    const whole = tagKey(written.replace(/[,;.!]+$/, ""));
    const tag = tags.find((item) => tagKey(item.name) === whole);
    const name = tag ? written : /^[\p{L}\p{N}_-]+/u.exec(written)?.[0];
    if (!name) continue;
    const known = tag ?? tags.find((item) => tagKey(item.name) === tagKey(name));
    if (known) {
      if (!tagIds.includes(known.id)) tagIds.push(known.id);
    } else if (!newTags.some((item) => tagKey(item) === tagKey(name))) newTags.push(name.replaceAll("_", " "));
    take("tag", index, `#${name}`, known?.id);
  }

  let date = today;
  for (const [pattern, read] of DATE_RULES) {
    const match = pattern.exec(text);
    const day = match && read(match, today);
    if (!match || !day) continue;
    date = day;
    take("date", match.index, match[0]);
    break;
  }

  const amount = findAmount(text);
  if (amount) take("amount", amount.match.index, amount.match[0]);

  const refused = amount
    ? undefined
    : [...text.matchAll(AMOUNT)]
        .map((match) => ({ match, problem: amountProblem(match[3]!) }))
        .find((item) => item.problem);
  if (refused) {
    const { index, 0: found } = refused.match;
    text = text.slice(0, index) + " ".repeat(found.length) + text.slice(index + found.length);
  }

  const raw = text
    .replace(/(?<=\s)[,;.!]+(?=\s)/g, "")
    .replace(/\s+/g, " ")
    .replace(/[\s,;]+$/, "")
    .trim();
  const title = raw.charAt(0).toUpperCase() + raw.slice(1);
  const key = normalize(title);
  const previous = key ? history.find((item) => normalize(item.title) === key) : undefined;
  const written = tagIds.length + newTags.length > 0;
  const known = new Set(tags.map((tag) => tag.id));

  // O último lançamento igual manda, mesmo sem rótulo: a pessoa pode ter tirado.
  const guess = previous ? undefined : guessTag(title, tags);
  const found = previous ? previous.tagIds.filter((id) => known.has(id)) : guess ? [guess.id] : [];
  const wanted = previous || written || guess ? null : missingTag(title, tags);
  // Quem apagou o rótulo, ou tirou de um lançamento parecido, não o quer de volta.
  const born =
    wanted !== null &&
    !history.some((item) => !item.tagIds.some((id) => known.has(id)) && commonTag(item.title)?.name === wanted);
  const learned = !written && (found.length > 0 || born);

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
    amountProblem: refused?.problem ?? null,
    kind,
    date,
    tagIds: learned ? found : tagIds,
    newTags: born ? [wanted] : newTags,
    learned,
    parts: parts.toSorted((a, b) => a.start - b.start),
  };
}

/**
 * "café 7 e pão 5" são dois gastos. Só separa quando cada pedaço tem um nome e, depois dele, o próprio valor; o dia e o
 * rótulo escritos no último valem para todos. Vazio quando a frase é um lançamento só.
 */
export function splitEntries(input: string, context: Context): QuickEntry[] {
  const pieces: { start: number; entry: QuickEntry }[] = [];
  let start = 0;
  for (const text of input.split(/(\s+e\s+|\s+\+\s+|\s*;\s*|,\s+)/u)) {
    if (pieces.length > 0 || start > 0 || text) {
      if (!/^(\s+e\s+|\s+\+\s+|\s*;\s*|,\s+)$/u.test(text)) {
        const entry = parseQuickEntry(text, context);
        const amount = entry.parts.find(({ type }) => type === "amount");
        if (!amount || !/\p{L}/u.test(text.slice(0, amount.start))) return [];
        pieces.push({ start, entry });
      }
    }
    start += text.length;
  }
  const last = pieces.at(-1);
  if (pieces.length < 2 || !last) return [];
  const has = (type: Part["type"], entry: QuickEntry) => entry.parts.some((part) => part.type === type);
  const others = pieces.slice(0, -1).map((piece) => piece.entry);
  const sameDate = has("date", last.entry) && !others.some((entry) => has("date", entry));
  const sameTags = has("tag", last.entry) && !others.some((entry) => has("tag", entry));
  return pieces.map(({ start: from, entry }) => ({
    ...entry,
    ...(sameDate && { date: last.entry.date }),
    ...(sameTags && { tagIds: last.entry.tagIds, newTags: last.entry.newTags, learned: false }),
    parts: entry.parts.map((part) => ({ ...part, start: part.start + from, end: part.end + from })),
  }));
}

/**
 * Como o valor recém-escrito fica em dinheiro: `84,90` vira `R$ 84,90`. Um número redondo pode ser quantidade ("10 pães
 * 8,50"), então ele espera um dia ou um rótulo vir depois.
 */
export function moneyInPlace(input: string, { parts }: Pick<QuickEntry, "parts">) {
  for (const { type, start, end } of parts) {
    const written = input.slice(start, end);
    if (type !== "amount" || !/^\d[\d.,]*$/.test(written)) continue;
    const settled = /[.,]\d{2}$/.test(written) || parts.some((part) => part.start > start);
    const cents = settled && parseMoney(written);
    if (cents) return { start, end, text: `R$ ${formatDecimal(cents)}` };
  }
  return null;
}

/** Os lançamentos que mais se repetem, cada um como foi da última vez. */
export function frequentEntries(history: readonly Transaction[], since: string, limit = 4): Transaction[] {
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
    .map(({ latest }) => latest);
}

const TAG_AT_END = /(?<=^|\s)#(\S*)$/u;

/** O rótulo do fim da frase ainda é só o começo de outro: "#la" com "Lazer" existindo. Devolve o nome escrito. */
export function unfinishedTag(input: string, tags: readonly Tag[]): string | null {
  const name = TAG_AT_END.exec(input)?.[1];
  if (name === undefined) return null;
  const key = tagKey(name);
  const names = tags.map((tag) => tagKey(tag.name));
  return names.includes(key) || !names.some((item) => item.startsWith(key)) ? null : name;
}

/** Rótulos que completam o `#` que está sendo escrito no fim da frase. */
export function tagCompletions(input: string, tags: readonly Tag[], limit = 5): { tag: Tag; text: string }[] {
  const match = TAG_AT_END.exec(input);
  if (!match) return [];
  const start = tagKey(match[1]!);
  return tags
    .filter((tag) => tagKey(tag.name).startsWith(start))
    .slice(0, limit)
    .map((tag) => ({ tag, text: `${input.slice(0, match.index)}#${tag.name.replaceAll(" ", "_")} ` }));
}
