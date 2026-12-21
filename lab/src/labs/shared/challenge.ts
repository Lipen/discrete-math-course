/* Pure normalization and checking for shared mini-challenge answers. */
export function normalizeChallengeAnswer(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[.?!]+$/g, "")
    .replace(/\s+/g, " ");
}

export function isChallengeAnswer(text: string, accepted: readonly string[]): boolean {
  if (!text.trim()) return false;
  const normalized = normalizeChallengeAnswer(text);
  return accepted.some((item) => normalizeChallengeAnswer(item) === normalized);
}
