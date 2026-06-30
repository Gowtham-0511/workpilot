// ─────────────────────────────────────────────────────────────────────────────
// Pure timesheet-planning logic.
//
// Deliberately framework-free (no Prisma, no "use server", no Next imports) so it
// can be unit-tested in isolation and reused. These functions encode the business
// rules that the server owns — the AI layer never influences them.
// ─────────────────────────────────────────────────────────────────────────────

export const BILLABLE_ACTIVITY_KEYWORDS = [
  "develop",
  "coding",
  "implementation",
  "engineering",
  "build",
  "delivery",
  "design",
];

export interface ActivityChoice {
  id: string;
  name: string;
}

/**
 * Split a day's working hours across N projects weighted by allocation %,
 * rounded to the nearest 0.5h, guaranteeing the total equals workingHoursPerDay.
 *
 * - An empty weight list returns [].
 * - A single project always gets the full day.
 * - Non-positive weights are treated as equal (weight 1) so a project is never
 *   silently dropped purely because its allocation % is missing.
 */
export function distributeDailyHours(
  workingHoursPerDay: number,
  weights: number[]
): number[] {
  if (weights.length === 0) return [];
  if (weights.length === 1) return [workingHoursPerDay];

  const safeWeights = weights.map((w) => (w > 0 ? w : 1));
  const totalWeight = safeWeights.reduce((sum, w) => sum + w, 0);

  const rounded = safeWeights.map(
    (w) => Math.round(((workingHoursPerDay * w) / totalWeight) * 2) / 2
  );

  // Correct rounding drift on the largest allocation so the day still totals
  // exactly workingHoursPerDay.
  const drift =
    Math.round((workingHoursPerDay - rounded.reduce((s, h) => s + h, 0)) * 2) /
    2;
  if (drift !== 0) {
    let largestIdx = 0;
    for (let i = 1; i < rounded.length; i++) {
      if (rounded[i] > rounded[largestIdx]) largestIdx = i;
    }
    rounded[largestIdx] = Math.max(0, rounded[largestIdx] + drift);
  }

  return rounded;
}

/**
 * Pick a sensible default activity for a project. Prefers a delivery-oriented
 * activity by keyword; falls back to the first available.
 */
export function pickDefaultActivity(
  activities: ActivityChoice[]
): ActivityChoice | null {
  if (activities.length === 0) return null;
  const preferred = activities.find((a) =>
    BILLABLE_ACTIVITY_KEYWORDS.some((kw) => a.name.toLowerCase().includes(kw))
  );
  return preferred ?? activities[0];
}
