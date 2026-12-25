/** Sem acento, em minúsculas e com espaços simples: a forma em que nomes são comparados. */
export const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
