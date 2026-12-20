// Rough token estimate only. Exact counts need the provider's tokenizer or
// its usage report, which we prefer whenever it is available.
export function estimateTokens(text: string): number {
  if (!text) return 0;
  const chars = text.length;
  const words = text.trim().split(/\s+/).length;
  return Math.max(1, Math.round((chars / 4 + words) / 2));
}

export function estimateMessagesTokens(messages: { content: string }[]): number {
  return messages.reduce((sum, m) => sum + estimateTokens(m.content) + 4, 0);
}
