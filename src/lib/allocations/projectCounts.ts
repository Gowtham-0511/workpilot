interface ProjectAssignment {
  employeeId: string;
  endDate: Date | null;
}

/** How many projects each employee is on, ignoring assignments that ended before today. */
export function countCurrentProjects(assignments: readonly ProjectAssignment[], now: Date): Record<string, number> {
  const today = now.toISOString().slice(0, 10);
  const counts: Record<string, number> = {};
  for (const { employeeId, endDate } of assignments) {
    if (endDate && endDate.toISOString().slice(0, 10) < today) continue;
    counts[employeeId] = (counts[employeeId] ?? 0) + 1;
  }
  return counts;
}
