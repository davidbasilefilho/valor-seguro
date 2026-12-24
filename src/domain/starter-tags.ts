import type { Tag } from "./types";

/** Rótulos com que todo mundo começa; dá para mudar ou apagar. */
export const STARTER_TAGS: readonly Omit<Tag, "id">[] = [
  { name: "Mercado", color: "beija" },
  { name: "Casa", color: "onca" },
  { name: "Transporte", color: "tartaruga" },
  { name: "Lazer", color: "garca" },
  { name: "Saúde", color: "arara" },
  { name: "Restaurantes", color: "mico" },
  { name: "Salário", color: "garoupa" },
];
