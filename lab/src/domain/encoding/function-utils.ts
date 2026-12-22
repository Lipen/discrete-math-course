/* Helpers shared by truth-table synthesis encoders. */

/** Число существенных переменных полной булевой функции; null для частичной. */
export function essentialVariableCount(f: number[]): number | null {
  const n = Math.round(Math.log2(f.length));
  if (n < 1 || 1 << n !== f.length) return null;
  if (f.some((value) => value === -1)) return null;
  let count = 0;
  for (let variable = 0; variable < n; variable++) {
    const mask = 1 << (n - 1 - variable);
    let essential = false;
    for (let row = 0; row < f.length; row++) {
      if (f[row] !== f[row ^ mask]) {
        essential = true;
        break;
      }
    }
    if (essential) count++;
  }
  return count;
}
