/**
 * Rounds percentages to whole numbers so the rounded values still add up to the
 * rounded total (largest-remainder method). 28.57 × 3 + 14.29 shows as
 * 29 + 29 + 28 + 14 = 100, never 101 (DF_0024).
 */
export function roundSharesToWhole(values: readonly number[]): number[] {
  const target = Math.round(values.reduce((sum, value) => sum + value, 0));
  const parts = values.map((value, index) => ({ index, base: Math.floor(value), fraction: value - Math.floor(value) }));
  let remaining = target - parts.reduce((sum, part) => sum + part.base, 0);
  const byFraction = [...parts].sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const part of byFraction) {
    if (remaining <= 0) break;
    part.base += 1;
    remaining--;
  }
  return parts.map((part) => part.base);
}
