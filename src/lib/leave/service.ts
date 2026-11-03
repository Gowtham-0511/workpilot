import { createTimeOffRequest, readLeaveCalendar } from "./repository";
import { leaveFormSchema, requestDays } from "./rules";

export async function bookTimeOff(employeeId: string, input: unknown) {
  const parsed = leaveFormSchema.safeParse(input);
  if (!parsed.success) return { success: false as const, error: parsed.error.issues.map((issue) => issue.message).join(". ") };
  const calendar = await readLeaveCalendar(employeeId);
  const value = parsed.data;
  if (value.fromDate < calendar.joiningDate || (calendar.exitDate && value.toDate > calendar.exitDate)) return { success: false as const, error: "Choose dates within your employment period." };
  const totalDays = requestDays(value, calendar);
  if (!totalDays) return { success: false as const, error: "No working days in this period. Choose a working date for Time Off, or Week Off for a scheduled rest day." };
  if (totalDays > 99.99) return { success: false as const, error: "A request can include at most 99 days. Split longer periods into separate requests." };
  try {
    await createTimeOffRequest(employeeId, value, totalDays, calendar);
    return { success: true as const };
  } catch (error: unknown) {
    if (error instanceof Error && "code" in error) return { success: false as const, error: "The request could not be saved. Refresh and try again." };
    return { success: false as const, error: error instanceof Error ? error.message : "Could not save your request." };
  }
}
