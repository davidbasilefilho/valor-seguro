import type { TagSpend } from "./summary";

const MAX_RINGS = 4;

/**
 * O selo do mês: um anel por rótulo que mais pesou, de fora para dentro, com a largura da fatia dele, e tantas pontas
 * quantos lançamentos houver (dentro do que ainda se lê como desenho).
 */
export function sealOf(spend: readonly TagSpend[], count: number) {
  const total = spend.reduce((sum, item) => sum + item.cents, 0);
  const petals = 9 + (count % 22);
  if (total === 0) return { petals, rings: [{ color: "--primary", share: 1 }] };
  const top = spend.slice(0, MAX_RINGS);
  const shares = top.map((item) => Math.max(0.12, item.cents / total));
  const sum = shares.reduce((a, b) => a + b, 0);
  return {
    petals,
    rings: top.map((item, index) => ({
      color: item.tag ? `--nota-${item.tag.color}` : "--primary",
      share: shares[index]! / sum,
    })),
  };
}
