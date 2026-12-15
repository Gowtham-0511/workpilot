import { describe, it, mock } from "node:test";
import assert from "node:assert/strict";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { DashboardGreeting } from "@/components/dashboard/DashboardGreeting";
import {
  formatLocalDateBadge,
  getGreeting,
  getGreetingForHour,
  getLocalIsoWeek,
} from "@/lib/greeting";

describe("dashboard greeting helpers", () => {
  it("maps hours to Good Morning, Good Afternoon, and Good Evening at exact boundaries", () => {
    const expectedByHour: Record<number, string> = {
      0: "Good Evening",
      4: "Good Evening",
      5: "Good Morning",
      9: "Good Morning",
      11: "Good Morning",
      12: "Good Afternoon",
      14: "Good Afternoon",
      16: "Good Afternoon",
      17: "Good Evening",
      20: "Good Evening",
      23: "Good Evening",
    };

    for (const [hourText, expected] of Object.entries(expectedByHour)) {
      const hour = Number(hourText);
      assert.equal(getGreetingForHour(hour), expected);
    }
  });

  it("evaluates system clock at 9:00 AM, 2:00 PM, and 8:00 PM local time (including IST)", () => {
    // 2026-12-15 09:00, 14:00, 20:00 in local time via mocked Date
    mock.timers.enable({ apis: ["Date"] });
    try {
      const cases = [
        { hour: 9, minute: 0, expected: "Good Morning" },
        { hour: 14, minute: 0, expected: "Good Afternoon" },
        { hour: 20, minute: 0, expected: "Good Evening" },
        { hour: 4, minute: 59, expected: "Good Evening" },
        { hour: 5, minute: 0, expected: "Good Morning" },
        { hour: 11, minute: 59, expected: "Good Morning" },
        { hour: 12, minute: 0, expected: "Good Afternoon" },
        { hour: 16, minute: 59, expected: "Good Afternoon" },
        { hour: 17, minute: 0, expected: "Good Evening" },
      ];

      for (const testCase of cases) {
        const localTime = new Date(2026, 11, 15, testCase.hour, testCase.minute, 0);
        mock.timers.setTime(localTime.getTime());
        assert.equal(
          getGreeting(),
          testCase.expected,
          `Expected ${testCase.expected} for ${testCase.hour}:${String(testCase.minute).padStart(2, "0")}`,
        );
      }
    } finally {
      mock.timers.reset();
    }
  });

  it("formats local date badge and ISO week accurately", () => {
    const sample = new Date(2026, 11, 15, 14, 0, 0); // Tue, Dec 15, 2026 local
    assert.equal(formatLocalDateBadge(sample), "TUE, DEC 15, 2026");
    assert.equal(getLocalIsoWeek(sample), 51);
  });

  it("does not bake Good Morning into SSR HTML", () => {
    const html = renderToStaticMarkup(
      React.createElement(DashboardGreeting, {
        name: "Deepika",
        subtitle: "Here's everything that needs you this week.",
      }),
    );

    assert.match(html, /Welcome, Deepika\./);
    assert.equal(html.includes("Good Morning"), false);
    assert.equal(html.includes("Good morning"), false);
    assert.equal(html.includes("Good Afternoon"), false);
    assert.equal(html.includes("Good Evening"), false);
  });
});
