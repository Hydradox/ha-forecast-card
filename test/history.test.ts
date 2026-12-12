import { describe, expect, it } from "vitest";
import { columnWidth } from "../src/views/chart";
import { createFormatters } from "../src/utils/format";
import { dailySlots, hourlySlots } from "../src/utils/forecast-view";
import { conditionAt, currentHourRain, hourlyRain, pastDailySlots, pastSlots, rainKind, toPoints } from "../src/utils/history";
import type { HistoryState } from "../src/utils/history";

const fmt = createFormatters("en", { language: "en", time_format: "24", time_zone: "server" }, "UTC");
const at = (iso: string) => new Date(iso).getTime() / 1000;
const now = new Date("2026-11-05T14:40:00Z");

describe("toPoints", () => {
  it("reads a sensor from its state and skips invalid readings", () => {
    const points = toPoints(
      [
        { s: "unavailable", lu: at("2026-11-05T10:00:00Z") },
        { s: "11.5", lu: at("2026-11-05T11:00:00Z") },
      ],
      "state",
    );
    expect(points).toEqual([{ time: at("2026-11-05T11:00:00Z") * 1000, value: 11.5, condition: undefined }]);
  });
  it("reads a weather entity from its temperature attribute", () => {
    const points = toPoints([{ s: "rainy", a: { temperature: 9 }, lu: at("2026-11-05T11:00:00Z") }], "attribute");
    expect(points[0]).toMatchObject({ value: 9, condition: "rainy" });
  });
});

describe("pastSlots", () => {
  const states: HistoryState[] = [
    { s: "10", lu: at("2026-11-05T11:10:00Z") },
    { s: "12", lu: at("2026-11-05T11:50:00Z") },
    { s: "14", lu: at("2026-11-05T13:20:00Z") },
  ];
  const points = toPoints(states, "state");

  it("averages inside an hour, carries the last value over empty hours and skips hours before the first reading", () => {
    const slots = pastSlots(points, undefined, now, 4, fmt);
    expect(slots.map((s) => [s.label, s.temperature])).toEqual([
      ["11:00", 11],
      ["12:00", 12],
      ["13:00", 14],
    ]);
    expect(slots.every((s) => s.isPast && !s.isCurrent)).toBe(true);
  });
  it("is empty when disabled or without data", () => {
    expect(pastSlots(points, undefined, now, 0, fmt)).toEqual([]);
    expect(pastSlots([], undefined, now, 4, fmt)).toEqual([]);
  });
  it("takes conditions from the weather history", () => {
    const weather: HistoryState[] = [{ s: "rainy", lu: at("2026-11-05T10:00:00Z") }, { s: "cloudy", lu: at("2026-11-05T12:40:00Z") }];
    expect(conditionAt(weather, at("2026-11-05T11:30:00Z") * 1000)).toBe("rainy");
    expect(pastSlots(points, weather, now, 4, fmt).map((s) => s.condition)).toEqual(["rainy", "rainy", "cloudy"]);
  });
  it("precedes Now without counting against the requested hours", () => {
    const past = pastSlots(points, undefined, now, 4, fmt);
    const slots = hourlySlots([], now, 3, fmt, { temperature: 18 }, "Now", past);
    expect(slots.map((s) => s.label)).toEqual(["11:00", "12:00", "13:00", "Now"]);
  });
});

describe("pastDailySlots", () => {
  const points = toPoints(
    [
      { s: "8", lu: at("2026-11-02T06:00:00Z") },
      { s: "15", lu: at("2026-11-02T15:00:00Z") },
      { s: "7", lu: at("2026-11-03T05:00:00Z") },
      { s: "12", lu: at("2026-11-03T14:00:00Z") },
      { s: "9", lu: at("2026-11-04T06:00:00Z") },
      { s: "13", lu: at("2026-11-04T13:00:00Z") },
      { s: "11", lu: at("2026-11-05T09:00:00Z") },
    ],
    "state",
  );
  const weather: HistoryState[] = [{ s: "rainy", lu: at("2026-11-01T00:00:00Z") }, { s: "sunny", lu: at("2026-11-04T12:00:00Z") }];

  it("keeps the most recent past days with their high and low, excluding today", () => {
    const slots = pastDailySlots(points, weather, now, 2, fmt);
    expect(slots.map((s) => [s.label, s.temperature, s.templow])).toEqual([
      ["Tue", 12, 7],
      ["Wed", 13, 9],
    ]);
    expect(slots.map((s) => s.condition)).toEqual(["rainy", "sunny"]);
  });
  it("is empty when disabled and precedes the forecast days", () => {
    expect(pastDailySlots(points, weather, now, 0, fmt)).toEqual([]);
    const forecast = [{ datetime: "2026-11-05T00:00:00+00:00", temperature: 14, templow: 9 }];
    const slots = dailySlots(forecast, now, 7, fmt, "Today", pastDailySlots(points, weather, now, 1, fmt));
    expect(slots.map((s) => s.label)).toEqual(["Wed", "Today"]);
  });
});

describe("columnWidth", () => {
  it("is shared by both views: fills the card, never below the minimum", () => {
    expect(columnWidth(440, 8, true)).toBe(55);
    expect(columnWidth(440, 11, true)).toBe(54);
    expect(columnWidth(440, 1, true)).toBe(110);
    expect(columnWidth(440, 1, false)).toBe(440);
  });
  it("can cap how many columns are visible at once", () => {
    const rules = { minColumn: 54, minVisible: 4, maxVisible: 7 };
    expect(columnWidth(448, 11, true, rules)).toBe(64);
    expect(columnWidth(448, 5, true, rules)).toBe(89.6);
  });
});

describe("rain sensor history", () => {
  const H = 3_600_000;
  const t0 = Date.UTC(2026, 10, 5, 10);
  const at = (hours: number, value: number) => ({ time: t0 + hours * H, value });

  it("tells the kind of sensor from its unit and state class", () => {
    expect(rainKind("mm/h", "measurement")).toBe("rate");
    expect(rainKind("mm", "total_increasing")).toBe("total");
    expect(rainKind("mm", "total")).toBe("total");
    expect(rainKind("mm", "measurement")).toBe("amount");
    expect(rainKind(undefined, undefined)).toBe("amount");
  });
  it("averages a rate over the time each value held", () => {
    // 4 mm/h for the first half hour, 0 for the rest; a value is carried in from before the hour
    const points = [at(-1, 4), { time: t0 + H / 2, value: 0 }];
    expect(hourlyRain(points, "rate", t0, t0 + 2 * H).get(t0)).toBe(2);
    expect(hourlyRain(points, "rate", t0, t0 + 2 * H).get(t0 + H)).toBe(0);
  });
  it("sums the increases of a counter and treats a drop as a reset", () => {
    const points = [at(-1, 5), at(0.25, 6), at(0.5, 7.5), at(1.5, 0.4), at(1.75, 1)];
    const rain = hourlyRain(points, "total", t0, t0 + 3 * H);
    expect(rain.get(t0)).toBe(2.5);
    expect(rain.get(t0 + H)).toBe(1); // reset to 0.4 counts as 0.4, then +0.6
    expect(rain.get(t0 + 2 * H)).toBe(0);
  });
  it("averages an amount, carries the last one and skips hours before the first reading", () => {
    const points = [at(1.2, 2), at(1.4, 4)];
    const rain = hourlyRain(points, "amount", t0, t0 + 3 * H);
    expect(rain.has(t0)).toBe(false);
    expect(rain.get(t0 + H)).toBe(3);
    expect(rain.get(t0 + 2 * H)).toBe(4);
  });
  it("applies the unit factor", () => {
    expect(hourlyRain([at(-1, 25.4)], "amount", t0, t0 + H, 1 / 25.4).get(t0)).toBe(1);
  });
  it("puts the rain on past hourly slots and sums it per past day", () => {
    const now = new Date(Date.UTC(2026, 10, 5, 12, 30));
    const temperature = Array.from({ length: 60 }, (_, i) => ({ time: Date.UTC(2026, 10, 3, 0) + i * H, value: 10 }));
    const rain = new Map([[Date.UTC(2026, 10, 5, 11), 1.5], [Date.UTC(2026, 10, 4, 3), 1], [Date.UTC(2026, 10, 4, 4), 0.5]]);
    const hourly = pastSlots(temperature, undefined, now, 2, fmt, rain);
    expect(hourly.map((slot) => slot.precipitation)).toEqual([undefined, 1.5]);
    const daily = pastDailySlots(temperature, undefined, now, 3, fmt, rain);
    expect(daily.map((slot) => slot.precipitation)).toEqual([undefined, 1.5]);
  });
  it("reads the current hour from the live state", () => {
    expect(currentHourRain("rate", "2.5", undefined, 2)).toBe(5);
    expect(currentHourRain("total", "10.5", at(-0.5, 10))).toBe(0.5);
    expect(currentHourRain("total", "0.2", at(-0.5, 10))).toBe(0.2);
    expect(currentHourRain("total", "10", undefined)).toBeUndefined();
    expect(currentHourRain("amount", "unavailable", undefined)).toBeUndefined();
  });
});
