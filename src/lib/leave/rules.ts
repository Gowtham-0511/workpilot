import { z } from "zod";

export const WEEK_OFF_CODE_PREFIX = "WEEK_OFF_";
export const isWeekOff = (code: string) => code.startsWith(WEEK_OFF_CODE_PREFIX);
export const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
export function parseDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date").refine((value) => dateKey(parseDate(value)) === value, "Choose a valid date");
export const leaveFormSchema = z.object({
  requestType: z.enum(["TIME_OFF", "WEEK_OFF"]),
  leaveTypeId: z.string(),
  duration: z.enum(["FULL_DAY", "HALF_DAY"]),
  fromDate: dateSchema,
  toDate: dateSchema,
  reason: z.string().max(2000, "Comments must be 2,000 characters or fewer"),
}).superRefine((value, context) => {
  if (value.requestType === "TIME_OFF" && !value.leaveTypeId) context.addIssue({ code: "custom", path: ["leaveTypeId"], message: "Select a leave type" });
  if (value.toDate < value.fromDate) context.addIssue({ code: "custom", path: ["toDate"], message: "End must be on or after start" });
  if (value.duration === "HALF_DAY" && value.fromDate !== value.toDate) context.addIssue({ code: "custom", path: ["toDate"], message: "Half Day is available for a single date only" });
  if (value.requestType === "WEEK_OFF" && value.duration !== "FULL_DAY") context.addIssue({ code: "custom", path: ["duration"], message: "Scheduled rest days use Full Day" });
  if ((parseDate(value.toDate).getTime() - parseDate(value.fromDate).getTime()) / 86400000 > 366) context.addIssue({ code: "custom", path: ["toDate"], message: "Select a period of no more than one year" });
});
export type LeaveFormValues = z.infer<typeof leaveFormSchema>;
export interface LeaveCalendar {
  weekendDays: string[];
  holidays: string[];
  joiningDate: string;
  exitDate: string | null;
  workingHoursPerDay: number;
}

export function requestDays(value: LeaveFormValues, calendar: LeaveCalendar): number {
  if (!leaveFormSchema.safeParse(value).success) return 0;
  let days = 0;
  for (const cursor = parseDate(value.fromDate); dateKey(cursor) <= value.toDate; cursor.setDate(cursor.getDate() + 1)) {
    const key = dateKey(cursor);
    if (key < calendar.joiningDate || (calendar.exitDate && key > calendar.exitDate)) continue;
    if (value.requestType === "TIME_OFF" && (calendar.holidays.includes(key) || calendar.weekendDays.includes(cursor.toLocaleDateString("en-US", { weekday: "long" }).toLowerCase()))) continue;
    days += value.duration === "HALF_DAY" ? 0.5 : 1;
  }
  return days;
}

export interface LeaveCoverage {
  fromDate: Date;
  toDate: Date;
  totalDays?: number | { toString(): string };
  leaveType?: { code: string };
}

/** Half-day requests are single-date requests; legacy full-day ranges remain intact. */
export function coverageForDate(date: Date, leaves: readonly LeaveCoverage[]) {
  const key = dateKey(date);
  const matching = leaves.filter((leave) => key >= dateKey(leave.fromDate) && key <= dateKey(leave.toDate));
  return {
    isRestDay: matching.some((leave) => isWeekOff(leave.leaveType?.code ?? "")),
    leaveFraction: Math.min(1, matching.filter((leave) => !isWeekOff(leave.leaveType?.code ?? "")).reduce((sum, leave) => sum + (Number(leave.totalDays) === 0.5 && dateKey(leave.fromDate) === dateKey(leave.toDate) ? 0.5 : 1), 0)),
  };
}

export function leaveDescription(name: string, code: string, days: number) {
  return isWeekOff(code) ? "Week Off · Scheduled rest day" : `${name}${days === 0.5 ? " · Half Day" : ""}`;
}

/** "1 day", "0.5 day", "2 days": a count of whole or half days with the right noun. */
export function formatDayCount(days: number) {
  return `${days} ${days > 1 ? "days" : "day"}`;
}
