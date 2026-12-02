import {
  addDays,
  compareDates,
  daysBetween,
  daysInMonth,
  formatClockTime,
  formatDateRange,
  formatDayHeading,
  formatDayMonth,
  formatMonthYear,
  formatDayMonthYear,
  formatEntryDate,
  formatMonthSpan,
  cycleAxisLabels,
  formatOrdinalDay,
  formatRelativeDay,
  formatWeekdayDayMonth,
  fromCalendarDate,
  isCalendarDate,
  isLeapYear,
  makeDate,
  parseDate,
  toCalendarDate,
} from "./dates";

describe("isLeapYear / daysInMonth", () => {
  it.each([
    [2024, true],
    [2025, false],
    [1900, false],
    [2000, true],
    [2100, false],
  ])("%i leap: %s", (year, leap) => {
    expect(isLeapYear(year)).toBe(leap);
  });

  it("knows every month length", () => {
    expect(
      [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => daysInMonth(2025, m)),
    ).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect(daysInMonth(2024, 2)).toBe(29);
  });
});

describe("makeDate / parseDate / isCalendarDate", () => {
  it("round-trips", () => {
    expect(makeDate(2026, 3, 7)).toBe("2026-03-07");
    expect(parseDate("2026-03-07")).toEqual({ year: 2026, month: 3, day: 7 });
  });

  it("rejects dates that don't exist", () => {
    expect(() => makeDate(2025, 2, 29)).toThrow(RangeError);
    expect(() => makeDate(2025, 13, 1)).toThrow(RangeError);
    expect(() => makeDate(2025, 4, 31)).toThrow(RangeError);
    expect(() => parseDate("2025-02-30")).toThrow(RangeError);
  });

  it.each([
    ["2024-02-29", true],
    ["2025-02-29", false],
    ["2025-12-31", true],
    ["2025-1-01", false],
    ["2025-00-10", false],
    ["25-10-2025", false],
    ["", false],
  ])("isCalendarDate(%j) is %s", (value, ok) => {
    expect(isCalendarDate(value)).toBe(ok);
  });
});

describe("addDays / daysBetween", () => {
  it("crosses month, year and leap-day boundaries", () => {
    expect(addDays("2025-01-31", 1)).toBe("2025-02-01");
    expect(addDays("2025-12-31", 1)).toBe("2026-01-01");
    expect(addDays("2026-01-01", -1)).toBe("2025-12-31");
    expect(addDays("2024-02-28", 1)).toBe("2024-02-29");
    expect(addDays("2025-02-28", 1)).toBe("2025-03-01");
    expect(addDays("2025-10-25", 0)).toBe("2025-10-25");
  });

  it("counts days either way", () => {
    expect(daysBetween("2025-10-25", "2025-11-24")).toBe(30);
    expect(daysBetween("2025-11-24", "2025-10-25")).toBe(-30);
    expect(daysBetween("2024-01-01", "2025-01-01")).toBe(366);
    expect(daysBetween("2025-03-01", "2025-03-01")).toBe(0);
  });

  it("isn't thrown off by DST in the device zone (pure UTC maths)", () => {
    expect(daysBetween("2025-03-01", "2025-04-01")).toBe(31);
    expect(daysBetween("2025-10-01", "2025-11-01")).toBe(31);
  });

  it("rejects fractional days", () => {
    expect(() => addDays("2025-01-01", 0.5)).toThrow(RangeError);
  });
});

describe("compareDates / toCalendarDate / formatting", () => {
  it("compares", () => {
    expect(compareDates("2025-01-02", "2025-01-10")).toBe(-1);
    expect(compareDates("2025-01-10", "2025-01-02")).toBe(1);
    expect(compareDates("2025-01-10", "2025-01-10")).toBe(0);
  });

  it("takes the local date of a moment", () => {
    expect(toCalendarDate(new Date(2025, 10, 16, 23, 59))).toBe("2025-11-16");
    expect(toCalendarDate(new Date(2025, 10, 16, 0, 0))).toBe("2025-11-16");
  });

  it("turns a date into a local moment on that day, and back", () => {
    const moment = fromCalendarDate("2024-02-29");
    expect([moment.getFullYear(), moment.getMonth(), moment.getDate()]).toEqual(
      [2024, 1, 29],
    );
    expect(toCalendarDate(fromCalendarDate("2025-12-31"))).toBe("2025-12-31");
    expect(() => fromCalendarDate("2025-02-30")).toThrow(RangeError);
  });

  it("formats like the design", () => {
    expect(formatDayMonth("2025-10-05")).toBe("5 Oct");
    expect(formatDateRange("2025-10-25", "2025-11-24")).toBe("25 Oct – 24 Nov");
  });
});

describe("formatWeekdayDayMonth", () => {
  it("prefixes the weekday", () => {
    expect(formatWeekdayDayMonth("2025-11-14")).toBe("Fri, 14 Nov");
    expect(formatWeekdayDayMonth("2026-11-16")).toBe("Mon, 16 Nov");
    expect(formatWeekdayDayMonth("2024-02-29")).toBe("Thu, 29 Feb");
    expect(formatWeekdayDayMonth("2027-01-03")).toBe("Sun, 3 Jan");
  });
});

describe("formatDayHeading", () => {
  it("names today and yesterday, then shows the weekday and date", () => {
    expect(formatDayHeading("2026-11-16", "2026-11-16")).toBe("Today");
    expect(formatDayHeading("2026-11-15", "2026-11-16")).toBe("Yesterday");
    expect(formatDayHeading("2026-11-13", "2026-11-16")).toBe("Fri, 13 Nov");
    expect(formatDayHeading("2026-12-31", "2027-01-01")).toBe("Yesterday");
  });
});

describe("formatEntryDate", () => {
  it("names today and yesterday alongside the full date", () => {
    expect(formatEntryDate("2026-11-22", "2026-11-22")).toBe(
      "Today · Sun, 22 Nov",
    );
    expect(formatEntryDate("2026-11-21", "2026-11-22")).toBe(
      "Yesterday · Sat, 21 Nov",
    );
  });

  it("shows only the full date for older days", () => {
    expect(formatEntryDate("2026-11-13", "2026-11-22")).toBe("Fri, 13 Nov");
  });

  it("handles a year boundary", () => {
    expect(formatEntryDate("2026-12-31", "2027-01-01")).toBe(
      "Yesterday · Thu, 31 Dec",
    );
  });
});

describe("formatRelativeDay", () => {
  it("names today and yesterday, then falls back to the date", () => {
    expect(formatRelativeDay("2026-11-16", "2026-11-16")).toBe("Today");
    expect(formatRelativeDay("2026-11-15", "2026-11-16")).toBe("Yesterday");
    expect(formatRelativeDay("2026-11-14", "2026-11-16")).toBe("14 Nov");
  });

  it("handles month and year boundaries", () => {
    expect(formatRelativeDay("2026-12-31", "2027-01-01")).toBe("Yesterday");
    expect(formatRelativeDay("2026-02-28", "2026-03-02")).toBe("28 Feb");
  });

  it("shows future dates as dates", () => {
    expect(formatRelativeDay("2026-11-17", "2026-11-16")).toBe("17 Nov");
  });
});

describe("formatOrdinalDay", () => {
  it.each([
    [1, "1st"],
    [2, "2nd"],
    [3, "3rd"],
    [4, "4th"],
    [11, "11th"],
    [12, "12th"],
    [13, "13th"],
    [21, "21st"],
    [22, "22nd"],
    [23, "23rd"],
    [25, "25th"],
    [30, "30th"],
    [31, "31st"],
  ])("%i → %s", (day, label) => {
    expect(formatOrdinalDay(day)).toBe(label);
  });
});

describe("cycleAxisLabels", () => {
  it("names each cycle by its months when they're all different", () => {
    expect(
      cycleAxisLabels([
        { startDate: "2026-07-01", endDate: "2026-07-31" },
        { startDate: "2026-08-14", endDate: "2026-09-13" },
      ]),
    ).toEqual(["Jul", "Aug–Sep"]);
  });

  it("switches every label to the start date when two months would repeat", () => {
    expect(
      cycleAxisLabels([
        { startDate: "2026-10-01", endDate: "2026-10-31" },
        { startDate: "2026-11-01", endDate: "2026-11-20" },
        { startDate: "2026-11-21", endDate: "2026-11-30" },
      ]),
    ).toEqual(["1 Oct", "1 Nov", "21 Nov"]);
  });

  it("handles no cycles", () => {
    expect(cycleAxisLabels([])).toEqual([]);
  });
});

describe("formatMonthYear", () => {
  it("names the month and year", () => {
    expect(formatMonthYear("2027-06-30")).toBe("Jun 2027");
    expect(formatMonthYear("2026-01-01")).toBe("Jan 2026");
  });
});

describe("formatDayMonthYear", () => {
  it("names the day, month and year", () => {
    expect(formatDayMonthYear("2027-06-27")).toBe("27 Jun 2027");
    expect(formatDayMonthYear("2026-01-01")).toBe("1 Jan 2026");
  });
});

describe("formatMonthSpan", () => {
  it("names the start and end months", () => {
    expect(formatMonthSpan("2026-09-25", "2026-10-24")).toBe("Sep–Oct");
    expect(formatMonthSpan("2026-12-25", "2027-01-24")).toBe("Dec–Jan");
  });

  it("names one month when the cycle stays in it", () => {
    expect(formatMonthSpan("2026-11-01", "2026-11-30")).toBe("Nov");
  });
});

describe("formatClockTime", () => {
  it.each([
    [0, 0, "12:00 am"],
    [9, 5, "9:05 am"],
    [11, 59, "11:59 am"],
    [12, 30, "12:30 pm"],
    [23, 1, "11:01 pm"],
  ])("%i:%i is %s", (hours, minutes, expected) => {
    expect(formatClockTime(new Date(2026, 10, 28, hours, minutes))).toBe(
      expected,
    );
  });
});
