/** Rough token estimate: ~4 chars per token for English/markdown. */
export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 4));
}
