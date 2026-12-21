/** One day of a timesheet row, as far as copying is concerned. */
export interface CopyableDay {
  /** A working day the row can take hours on (not a weekend, holiday, full leave, closed allocation, …). */
  isOpen: boolean;
  /** The most hours this day can take (daily hours less any partial leave). */
  maxHours: number;
}

export type CopyRowResult =
  | { ok: true; hours: number[]; notes: string[]; sourceIndex: number; copiedTo: number }
  | { ok: false; error: string };

/**
 * Copies the first working day's hours and note to the row's other working days.
 * Nothing is invented: an empty first day is an error rather than a default of
 * 8 hours (DF_0050), and weekend columns are skipped wherever the week starts (DF_0051).
 */
export function copyFirstWorkingDay(hours: readonly number[], notes: readonly string[], days: readonly CopyableDay[]): CopyRowResult {
  const sourceIndex = days.findIndex((day, index) => day.isOpen && ((hours[index] ?? 0) > 0 || (notes[index] ?? "").trim() !== ""));
  if (sourceIndex === -1) {
    return { ok: false, error: "Enter hours or a note on the first working day, then copy it to the rest of the week." };
  }
  const sourceHours = hours[sourceIndex] ?? 0;
  const sourceNote = notes[sourceIndex] ?? "";
  const nextHours = [...hours];
  const nextNotes = [...notes];
  let copiedTo = 0;
  days.forEach((day, index) => {
    if (index === sourceIndex || !day.isOpen) return;
    nextHours[index] = Math.min(sourceHours, Math.max(0, day.maxHours));
    nextNotes[index] = sourceNote;
    copiedTo++;
  });
  return { ok: true, hours: nextHours, notes: nextNotes, sourceIndex, copiedTo };
}
