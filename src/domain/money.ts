const BRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const BRL_ROUND = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
  maximumFractionDigits: 0,
});
const COMPACT = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
const DECIMAL = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const MAX_CENTS = 100_000_000_000;

export const formatMoney = (cents: number) => BRL.format(cents / 100);
export const formatMoneyRound = (cents: number) => BRL_ROUND.format(cents / 100);
export const formatCompact = (cents: number) => COMPACT.format(cents / 100);
export const formatDecimal = (cents: number) => DECIMAL.format(cents / 100);

/**
 * Lê um valor como se escreve no Brasil: `1.234,56`, `1234,5`, `1.500` (mil e
 * quinhentos). Um ponto seguido de um ou dois dígitos no fim vale como vírgula,
 * porque é o que o teclado numérico de muitos celulares oferece.
 */
export function parseMoney(text: string): number | null {
  const clean = text.replace(/r\$|\s/gi, "");
  if (!/^\d[\d.]*(,\d{1,2})?$/.test(clean)) return null;
  const dotted = /^(\d+)\.(\d{1,2})$/.exec(clean);
  const [whole = "", fraction = ""] = dotted
    ? [dotted[1], dotted[2]]
    : clean.replaceAll(".", "").split(",");
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return cents > 0 && cents <= MAX_CENTS ? cents : null;
}
