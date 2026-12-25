/** Os limites de cada campo. O aparelho e o Convex leem daqui, para um não aceitar o que o outro recusa. */
export const LIMITS = {
  title: 120,
  notes: 1000,
  tagName: 40,
  budgetName: 80,
  tagsPerItem: 20,
  cents: 100_000_000_000,
} as const;

export const isDay = (text: string) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(text);

const fitTags = (tagIds: readonly string[]) => [...new Set(tagIds)].slice(0, LIMITS.tagsPerItem);

/** Um título longo demais continua inteiro na anotação. */
export function fitTransaction<Row extends { title: string; notes: string; tagIds: string[] }>(row: Row): Row {
  const long = row.title.length > LIMITS.title;
  return {
    ...row,
    title: row.title.slice(0, LIMITS.title).trim(),
    notes: (long ? `${row.title}\n${row.notes}` : row.notes).slice(0, LIMITS.notes).trim(),
    tagIds: fitTags(row.tagIds),
  };
}

export const fitTag = <Row extends { name: string }>(row: Row): Row => ({
  ...row,
  name: row.name.slice(0, LIMITS.tagName).trim(),
});

export const fitBudget = <Row extends { name: string; tagIds: string[] }>(row: Row): Row => ({
  ...row,
  name: row.name.slice(0, LIMITS.budgetName).trim(),
  tagIds: fitTags(row.tagIds),
});
