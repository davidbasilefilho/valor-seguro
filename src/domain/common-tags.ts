import type { Tag } from "./types";

/** Os rótulos mais comuns. Ninguém começa com eles: servem de exemplo e nascem quando um lançamento pede. */
export const COMMON_TAGS: readonly Omit<Tag, "id">[] = [
  { name: "Mercado", color: "beija" },
  { name: "Casa", color: "onca" },
  { name: "Transporte", color: "tartaruga" },
  { name: "Lazer", color: "garca" },
  { name: "Saúde", color: "arara" },
  { name: "Restaurantes", color: "mico" },
  { name: "Salário", color: "garoupa" },
];
