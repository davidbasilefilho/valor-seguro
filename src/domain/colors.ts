/**
 * Cores dos rótulos, as oito primeiras das cédulas do real; os valores estão em `styles.css` como `--nota-*`. A ordem
 * deixa vizinhas distinguíveis para quem não vê bem o vermelho e o verde, e é nela que rótulos novos recebem cor.
 */
export const COLORS = [
  { name: "arara", label: "Carmim, da nota de 10" },
  { name: "garoupa", label: "Azul-petróleo, da nota de 100" },
  { name: "onca", label: "Marrom, da nota de 50" },
  { name: "tartaruga", label: "Azul, da nota de 2" },
  { name: "mico", label: "Amarelo, da nota de 20" },
  { name: "garca", label: "Violeta, da nota de 5" },
  { name: "beija", label: "Verde, da antiga nota de 1" },
  { name: "lobo", label: "Cinza, da nota de 200" },
  { name: "rosa", label: "Rosa" },
  { name: "oliva", label: "Verde-oliva" },
  { name: "anil", label: "Anil" },
  { name: "telha", label: "Telha" },
] as const;

export type ColorName = (typeof COLORS)[number]["name"];

export const isColor = (value: string): value is ColorName => COLORS.some((color) => color.name === value);

export const colorVar = (name: string) => `var(--nota-${isColor(name) ? name : "lobo"})`;

/** A cor menos usada, para rótulos criados sem escolher uma. O cinza fica de fora: parece "Sem rótulo". */
export function nextColor(used: readonly string[]): ColorName {
  const count = (name: string) => used.filter((color) => color === name).length;
  return COLORS.filter(({ name }) => name !== "lobo").reduce((best, color) =>
    count(color.name) < count(best.name) ? color : best
  ).name;
}
