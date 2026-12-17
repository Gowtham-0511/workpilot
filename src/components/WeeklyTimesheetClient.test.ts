import { it } from "node:test";
import assert from "node:assert/strict";
import { createElement, type ComponentProps } from "react";
import { renderToString } from "react-dom/server";
import WeeklyTimesheetClient from "./WeeklyTimesheetClient";

function renderWeek(fridayHours: number) {
  const props: ComponentProps<typeof WeeklyTimesheetClient> = {
    initialHeader: { id: "h", weekStart: "2026-12-07T00:00:00.000Z", weekEnd: "2026-12-13T23:59:59.999Z", expectedHours: 40, submittedHours: 0, status: "DRAFT" },
    initialDays: Array.from({ length: 7 }, (_, index) => ({
      id: `d${index}`,
      workDate: new Date(Date.UTC(2026, 11, 7 + index)).toISOString(),
      expectedHours: index < 5 ? 8 : 0,
      loggedHours: 0,
      isHoliday: false,
      isLeave: false,
      holidayName: null,
      entries: index === 4 ? [{ projectId: "p", projectActivityId: "a", billingType: "BILLABLE" as const, hours: fridayHours, description: "x" }] : [],
    })),
    allocatedProjects: [{ id: "p", name: "Project", projectCode: "P" }],
    projectActivities: [{ id: "a", projectId: "p", name: "Testing", billingType: "BILLABLE" }],
    isBench: false, weeklyHours: 40, workingHoursPerDay: 8, weekendDays: ["saturday", "sunday"], employeeId: "e",
    leaveTypes: [], shiftOptions: [], locationOptions: [], categoryOptions: [],
  };
  return renderToString(createElement(WeeklyTimesheetClient, props));
}

it("shows a daily limit warning instead of crashing when a day goes over its hours", () => {
  assert.doesNotMatch(renderWeek(8), /Daily Limit Exceeded/);
  assert.match(renderWeek(8.5), /Daily Limit Exceeded/);
});
