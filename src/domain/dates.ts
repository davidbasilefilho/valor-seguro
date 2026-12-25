/** Dias são textos `AAAA-MM-DD`: comparam em ordem e não mudam com o fuso. */
const pad = (value: number) => String(value).padStart(2, "0");

export const toDay = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

export const today = () => toDay(new Date());

/** Meio-dia, para somar dias sem tropeçar em horário de verão. */
export const fromDay = (day: string) => new Date(`${day}T12:00:00`);

export function addDays(day: string, amount: number) {
  const date = fromDay(day);
  date.setDate(date.getDate() + amount);
  return toDay(date);
}

export const daysBetween = (start: string, end: string) =>
  Math.round((fromDay(end).getTime() - fromDay(start).getTime()) / 86_400_000);

/** `AAAA-MM`. */
export const monthOf = (day: string) => day.slice(0, 7);

export function addMonths(month: string, amount: number) {
  const date = fromDay(`${month}-01`);
  date.setMonth(date.getMonth() + amount);
  return monthOf(toDay(date));
}

export function monthRange(month: string) {
  const start = `${month}-01`;
  return { start, end: addDays(`${addMonths(month, 1)}-01`, -1) };
}

/** O dia existe no calendário: 31/02 vira março no `Date`, e aqui é recusado. */
export function makeDay(year: number, month: number, day: number): string | null {
  const date = new Date(year, month - 1, day, 12);
  return date.getMonth() === month - 1 && date.getDate() === day ? toDay(date) : null;
}

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat("pt-BR", options);
  return (day: string) => formatter.format(fromDay(day));
};
const monthLong = format({ month: "long" });
const monthShort = format({ month: "short" });
const dayLong = format({ weekday: "long", day: "numeric", month: "long" });
const dayLongYear = format({ day: "numeric", month: "long", year: "numeric" });
const dayShort = format({ day: "numeric", month: "short" });

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** No meio de uma frase: "outubro de 2026". */
export const formatMonthInline = (month: string) => `${monthLong(`${month}-01`)} de ${month.slice(0, 4)}`;
export const formatMonth = (month: string) => capitalize(formatMonthInline(month));
export const formatMonthName = (month: string) => monthLong(`${month}-01`);
export const formatMonthShort = (month: string) => monthShort(`${month}-01`).replace(".", "");
export const formatDayShort = (day: string) => dayShort(day).replace(".", "");

/** "Hoje", "Ontem" e "Amanhã" em toda parte; os outros dias, curtos. */
export const formatDayNear = (day: string, now: string) =>
  Math.abs(daysBetween(day, now)) <= 1 ? formatDay(day, now) : formatDayShort(day);

export function formatDay(day: string, now = today()) {
  if (day === now) return "Hoje";
  if (day === addDays(now, -1)) return "Ontem";
  if (day === addDays(now, 1)) return "Amanhã";
  return capitalize(day.slice(0, 4) === now.slice(0, 4) ? dayLong(day) : dayLongYear(day));
}

/** Um mês `AAAA-MM` que existe; o endereço da página pode trazer qualquer coisa. */
export const parseMonth = (value: unknown) =>
  typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) ? value : undefined;
