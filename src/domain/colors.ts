/** Cores dos rótulos, uma por cédula do real; os valores estão em `styles.css` como `--nota-*`. */
export const COLORS = [
  { name: "tartaruga", label: "Azul-claro, da nota de 2" },
  { name: "garca", label: "Violeta, da nota de 5" },
  { name: "arara", label: "Carmim, da nota de 10" },
  { name: "mico", label: "Amarelo, da nota de 20" },
  { name: "onca", label: "Marrom, da nota de 50" },
  { name: "garoupa", label: "Azul-petróleo, da nota de 100" },
  { name: "lobo", label: "Cinza, da nota de 200" },
  { name: "beija", label: "Verde, da antiga nota de 1" },
] as const;

export type ColorName = (typeof COLORS)[number]["name"];

export const isColor = (value: string): value is ColorName =>
  COLORS.some((color) => color.name === value);

export const colorVar = (name: string) => `var(--nota-${isColor(name) ? name : "lobo"})`;

/** A cor menos usada, para rótulos criados sem escolher uma. */
export function nextColor(used: readonly string[]): ColorName {
  const count = (name: string) => used.filter((color) => color === name).length;
  return COLORS.reduce((best, color) => (count(color.name) < count(best.name) ? color : best)).name;
}
