import { render } from "lit";
import { describe, expect, it } from "vitest";
import { createTranslator } from "../src/localize";
import { renderChart } from "../src/views/chart";
import { parseConfig } from "../src/config";
import type { HassEntity } from "../src/types/ha";
import { alertKind, alertsBySlot, collectAlerts, compactAlerts, formatWindow, parseAlertsConfig, readAlerts } from "../src/utils/alerts";
import { createFormatters } from "../src/utils/format";

const entity = (entity_id: string, state: string, attributes: Record<string, unknown> = {}): HassEntity => ({
  entity_id,
  state,
  attributes,
  last_changed: "",
  last_updated: "",
});
const NOW = new Date("2026-11-05T12:00:00Z");

describe("alert adapters", () => {
  it("maps Meteoalarm awareness colours to levels and ignores green", () => {
    const base = { event: "Rain", headline: "Heavy rain", expires: "2026-11-05T23:59:00Z", attribution: "MeteoAlarm" };
    const yellow = readAlerts(entity("binary_sensor.meteoalarm_madrid", "on", { ...base, awareness_level: "2; yellow; Moderate" }), {
      entity: "binary_sensor.meteoalarm_madrid",
    });
    expect(yellow).toMatchObject([{ level: 1, title: "Rain", kind: "rain", source: "Meteoalarm", description: "Heavy rain" }]);
    expect(yellow[0].expires?.toISOString()).toBe("2026-11-05T23:59:00.000Z");

    const orange = readAlerts(entity("binary_sensor.meteoalarm_madrid", "on", { ...base, severity: "Severe" }), {
      entity: "binary_sensor.meteoalarm_madrid",
    });
    expect(orange[0].level).toBe(2);

    const green = entity("binary_sensor.meteoalarm_madrid", "on", { ...base, awareness_level: "1; green; Minor" });
    expect(readAlerts(green, { entity: green.entity_id })).toEqual([]);
  });

  it("ignores an inactive entity", () => {
    const off = entity("binary_sensor.meteoalarm_madrid", "off", { event: "Rain", severity: "Severe" });
    expect(readAlerts(off, { entity: off.entity_id })).toEqual([]);
  });

  // Attribute shape of the `nws_alerts` integration (finity69x2/nws_alerts).
  const nwsAlert = (over: Record<string, unknown>) => ({
    Event: "Flood Watch",
    ID: "a1",
    URL: "https://api.weather.gov/alerts/a1",
    Headline: "Flood Watch issued",
    Type: "Alert",
    VTEC: [],
    Status: "Actual",
    Severity: "Moderate",
    Certainty: "Possible",
    Sent: "2026-11-05T08:00:00-05:00",
    Onset: "2026-11-05T14:00:00-05:00",
    Expires: "2026-11-05T20:00:00-05:00",
    Ends: "2026-11-06T06:00:00-05:00",
    AreasAffected: "Somewhere",
    Description: "Flooding is possible.",
    Instruction: null,
    NWSCode: null,
    ...over,
  });
  const nws = (...alerts: Record<string, unknown>[]) =>
    entity("sensor.nws_alerts_alerts", String(alerts.length), { Alerts: alerts, attribution: "Data provided by weather.gov" });

  it("reads the NWS `Alerts` list with CAP severity", () => {
    const sensor = nws(nwsAlert({}), nwsAlert({ Event: "Tornado Warning", Severity: "Extreme" }));
    const alerts = readAlerts(sensor, { entity: sensor.entity_id });
    expect(alerts.map((a) => [a.title, a.level, a.source])).toEqual([["Flood Watch", 2, "NWS"], ["Tornado Warning", 4, "NWS"]]);
    expect(alerts[0].description).toBe("Flooding is possible.");
    expect(alerts[0].starts?.toISOString()).toBe("2026-11-05T19:00:00.000Z");
    expect(alerts[0].id).not.toBe(alerts[1].id);
  });

  it("ends an NWS alert at `Ends`, falling back to `Expires`", () => {
    const end = (over: Record<string, unknown>) => {
      const sensor = nws(nwsAlert(over));
      return readAlerts(sensor, { entity: sensor.entity_id })[0].expires?.toISOString();
    };
    expect(end({})).toBe("2026-11-06T11:00:00.000Z");
    expect(end({ Ends: null })).toBe("2026-11-06T01:00:00.000Z");
    expect(end({ Ends: null, Expires: null })).toBeUndefined();
  });

  it("keeps an NWS alert whose notice expired but whose event has not ended", () => {
    const sensor = nws(nwsAlert({ Expires: "2026-11-05T11:00:00Z" }));
    expect(collectAlerts({ [sensor.entity_id]: sensor }, { entities: [sensor.entity_id] }, NOW)).toHaveLength(1);
  });

  it("shows nothing for an empty NWS list", () => {
    const sensor = nws();
    expect(readAlerts(sensor, { entity: sensor.entity_id })).toEqual([]);
  });

  // Attribute shape of the core `environment_canada` alert sensors.
  it("reads numbered Environment Canada alerts and derives the level from the sensor type", () => {
    const attrs = {
      location: "Ottawa",
      station: "on-118",
      alert_1: "Yellow Warning - Rainfall",
      alert_time_1: "2026-11-05T10:00:00+00:00",
      alert_2: "Yellow Warning - Wind",
      alert_time_2: null,
    };
    const read = (id: string) => readAlerts(entity(id, "2", attrs), { entity: id });
    const warnings = read("sensor.home_warnings");
    expect(warnings.map((a) => [a.title, a.level, a.kind])).toEqual([
      ["Yellow Warning - Rainfall", 3, "rain"],
      ["Yellow Warning - Wind", 3, "wind"],
    ]);
    expect(warnings[0].starts).toBeUndefined();
    expect(warnings[0].expires).toBeUndefined();
    expect(read("sensor.home_watches")[0].level).toBe(2);
    expect(read("sensor.home_statements")[0].level).toBe(1);
    expect(read("sensor.home_endings")).toEqual([]);
  });

  it("shows nothing for an Environment Canada sensor without alerts", () => {
    const sensor = entity("sensor.home_warnings", "0", {});
    expect(readAlerts(sensor, { entity: sensor.entity_id })).toEqual([]);
  });

  it("supports custom attributes and level maps", () => {
    const sensor = entity("sensor.mine", "activo", { nivel: "fuerte", titulo: "Ola de calor", fin: "2026-11-07T00:00:00Z" });
    const [alert] = readAlerts(sensor, {
      entity: sensor.entity_id,
      adapter: "custom",
      level_attr: "nivel",
      event_attr: "titulo",
      expires_attr: "fin",
      levels: { leve: 1, fuerte: 3 },
    });
    expect(alert).toMatchObject({ level: 3, title: "Ola de calor", kind: "temperature" });
  });

  it("sorts by severity, drops expired alerts and respects min_level", () => {
    const states = {
      "sensor.a": entity("sensor.a", "2", {
        alerts: [
          { event: "Old", severity: "Extreme", expires: "2026-11-05T11:00:00Z" },
          { event: "Low", severity: "Minor" },
          { event: "High", severity: "Severe" },
        ],
      }),
    };
    expect(collectAlerts(states, { entities: ["sensor.a"] }, NOW).map((a) => a.title)).toEqual(["High", "Low"]);
    expect(collectAlerts(states, { entities: ["sensor.a"], min_level: 3 }, NOW).map((a) => a.title)).toEqual(["High"]);
    expect(collectAlerts(states, { entities: ["sensor.missing"] }, NOW)).toEqual([]);
  });
});

describe("alert helpers", () => {
  it("classifies the event", () => {
    expect(alertKind("Viento fuerte")).toBe("wind");
    expect(alertKind("Lluvia")).toBe("rain");
    expect(alertKind("Ola de calor")).toBe("temperature");
    expect(alertKind("Avalanche")).toBe("general");
  });

  it("formats the time window", () => {
    const fmt = createFormatters("en", { language: "en", time_format: "24", time_zone: "server" }, "UTC");
    const labels = { today: "Today", until: "Until" };
    const at = (iso: string) => new Date(iso);
    expect(formatWindow({ starts: at("2026-11-05T18:00:00Z"), expires: at("2026-11-05T23:59:00Z") }, NOW, fmt, labels)).toBe("Today 18:00 – 23:59");
    expect(formatWindow({ starts: at("2026-11-07T06:00:00Z"), expires: at("2026-11-08T09:00:00Z") }, NOW, fmt, labels)).toBe("Sat 06:00 – Sun 09:00");
    expect(formatWindow({ expires: at("2026-11-05T23:59:00Z") }, NOW, fmt, labels)).toBe("Until Today 23:59");
    expect(formatWindow({}, NOW, fmt, labels)).toBe("");
  });

  it("compacts defaults", () => {
    expect(compactAlerts({ entities: [] })).toBeUndefined();
    expect(compactAlerts({ entities: ["sensor.a"], min_level: 1, max_visible: 1 })).toEqual({ entities: ["sensor.a"] });
    expect(compactAlerts({ entities: ["sensor.a"], min_level: 3, max_visible: 2 })).toEqual({ entities: ["sensor.a"], min_level: 3, max_visible: 2 });
  });
});

describe("alerts on the chart", () => {
  const fmt = createFormatters("en", { language: "en", time_format: "24", time_zone: "server" }, "UTC");
  const alert = (id: string, starts?: string, expires?: string) => ({
    id,
    level: 1 as const,
    kind: "rain" as const,
    title: id,
    source: "x",
    starts: starts ? new Date(starts) : undefined,
    expires: expires ? new Date(expires) : undefined,
  });
  const hour = (h: number, over = {}) => {
    const start = Date.parse(`2026-11-05T${h}:00:00Z`);
    return { key: String(start), label: "", isCurrent: h === 12, start, ...over };
  };
  const hours = [hour(11, { isPast: true }), hour(12), hour(13), hour(14), hour(15)];
  const days = [5, 6, 7].map((d) => ({ key: `2026-11-0${d}T00:00:00Z`, label: "", isCurrent: d === 5 }));
  const ids = (slots: typeof hours | typeof days, kind: "hourly" | "daily", ...alerts: ReturnType<typeof alert>[]) =>
    alertsBySlot(slots, alerts, kind, NOW, fmt).map((list) => list.map((a) => a.id).join());

  it("marks the hours the window overlaps, with an exclusive end", () => {
    expect(ids(hours, "hourly", alert("a", "2026-11-05T13:30:00Z", "2026-11-05T15:00:00Z"))).toEqual(["", "", "a", "a", ""]);
  });

  it("marks recorded hours back to the start of the alert", () => {
    expect(ids(hours, "hourly", alert("a", "2026-11-05T09:00:00Z", "2026-11-05T13:00:00Z"))).toEqual(["a", "a", "", "", ""]);
  });

  it("marks recorded days back to the start of the alert", () => {
    const recorded = [3, 4].map((d) => ({ key: `past-2026-11-0${d}`, label: "", isCurrent: false, isPast: true }));
    expect(ids([...recorded, ...days], "daily", alert("a", "2026-11-04T08:00:00Z", "2026-11-06T00:00:00Z"))).toEqual(["", "a", "a", "", ""]);
    expect(ids([...recorded, ...days], "daily", alert("a", undefined, "2026-11-06T00:00:00Z"))).toEqual(["", "", "a", "", ""]);
  });

  it("treats a missing start as already in force", () => {
    expect(ids(hours, "hourly", alert("a", undefined, "2026-11-05T14:00:00Z"))).toEqual(["", "a", "a", "", ""]);
  });

  it("marks an alert without end where it starts, or from its start to Now when it already has", () => {
    expect(ids(hours, "hourly", alert("a", "2026-11-05T14:20:00Z"))).toEqual(["", "", "", "a", ""]);
    expect(ids(hours, "hourly", alert("a", "2026-11-05T08:00:00Z"))).toEqual(["a", "a", "", "", ""]);
  });

  it("marks nothing without times or beyond the forecast", () => {
    expect(ids(hours, "hourly", alert("a"), alert("b", "2026-11-06T00:00:00Z"))).toEqual(["", "", "", "", ""]);
  });

  it("stretches a column until the next one when the forecast skips hours", () => {
    const sparse = [hour(12), hour(15), hour(18)];
    expect(ids(sparse, "hourly", alert("a", "2026-11-05T16:00:00Z", "2026-11-05T17:00:00Z"))).toEqual(["", "a", ""]);
  });

  it("marks the days of the window, not the one after a midnight end", () => {
    expect(ids(days, "daily", alert("a", "2026-11-05T22:00:00Z", "2026-11-07T00:00:00Z"))).toEqual(["a", "a", ""]);
    expect(ids(days, "daily", alert("a", "2026-11-06T10:00:00Z"))).toEqual(["", "a", ""]);
    expect(ids(days, "daily", alert("a", undefined, "2026-11-06T10:00:00Z"))).toEqual(["a", "a", ""]);
  });

  it("leaves out alerts below the minimum level and lists the rest by level", () => {
    const states = Object.fromEntries(
      [1, 3, 2].map((level) => [
        `sensor.l${level}`,
        { state: "on", attributes: { level: String(level), title: `l${level}`, start: "2026-11-05T13:00:00Z", end: "2026-11-05T14:00:00Z" } },
      ]),
    );
    const entities = Object.keys(states).map((entity) => ({
      entity,
      adapter: "custom" as const,
      level_attr: "level",
      levels: { "1": 1 as const, "2": 2 as const, "3": 3 as const },
    }));
    const alerts = collectAlerts(states as never, { entities, min_level: 2 }, NOW);
    expect(alertsBySlot(hours, alerts, "hourly", NOW, fmt)[2].map((a) => a.level)).toEqual([3, 2]);
  });

  it("draws at most two badges per column, the most severe on top", () => {
    const window = ["2026-11-05T13:00:00Z", "2026-11-05T14:00:00Z"] as const;
    const alerts = ([3, 2, 1] as const).map((level) => ({ ...alert(`l${level}`, ...window), level }));
    const host = document.createElement("div");
    render(
      renderChart({
        kind: "hourly", slots: hours, alerts, now: NOW, width: 400, temperatureUnit: "°C", precipitationUnit: "mm",
        thresholds: { cold: 0, hot: 35 }, fmt, localize: createTranslator("en"),
      }),
      host,
    );
    const badges = [...host.querySelectorAll(".alert-badge")];
    expect(badges.map((badge) => badge.className)).toEqual(["alert-badge rank-1", "alert-badge rank-0"]);
    expect(badges[1].getAttribute("title")).toContain("l3");
    expect(host.querySelectorAll(".labels .alerted")).toHaveLength(1);
  });

  it("shares one badge between alerts of the same title and level", () => {
    const make = (id: string, title: string, level: 1 | 2) => ({ ...alert(id, "2026-11-05T11:00:00Z", "2026-11-05T13:00:00Z"), title, level });
    const alerts = [make("a", "Wind", 2), make("b", "Wind", 2), make("c", "Rain", 1)];
    const host = document.createElement("div");
    render(
      renderChart({
        kind: "hourly", slots: hours, alerts, now: NOW, width: 400, temperatureUnit: "°C", precipitationUnit: "mm",
        thresholds: { cold: 0, hot: 35 }, fmt, localize: createTranslator("en"),
      }),
      host,
    );
    const [, current] = host.querySelectorAll(".alerted-icon");
    const grid = host.querySelector<HTMLElement>(".grid")!;
    expect(grid.classList.contains("has-past")).toBe(true);
    expect(grid.getAttribute("style")).toMatch(/--past-width:[1-9]/);
    const titles = [...current.querySelectorAll(".alert-badge")].map((badge) => badge.getAttribute("title")!);
    expect(titles).toHaveLength(2);
    expect(titles[0]).toContain("Rain");
    expect(titles[1].split("\n")).toHaveLength(2);
  });

  it("reads a date without time as the whole day", () => {
    const [read] = readAlerts(
      { entity_id: "sensor.a", state: "on", attributes: { level: "2", title: "x", start: "2026-11-05", end: "2026-11-06" } } as never,
      { entity: "sensor.a", adapter: "custom", level_attr: "level" },
    );
    expect(read.starts).toEqual(new Date(2026, 10, 5));
    expect(read.expires).toEqual(new Date(2026, 10, 6, 23, 59, 59, 999));
  });

  it("keeps every alert of a column in the given order", () => {
    const both = [alert("red", "2026-11-05T13:00:00Z", "2026-11-05T14:00:00Z"), alert("yellow", undefined, "2026-11-05T14:00:00Z")];
    expect(ids(hours, "hourly", ...both)[2]).toBe("red,yellow");
  });
});

describe("alerts config", () => {
  it("accepts entity ids and adapter objects", () => {
    expect(() => parseAlertsConfig({ entities: ["sensor.a", { entity: "sensor.b", adapter: "custom", levels: { x: 2 } }], min_level: 2, max_visible: 3 })).not.toThrow();
    expect(() => parseConfig({ entity: "weather.a", alerts: { entities: ["sensor.a"] } })).not.toThrow();
  });

  it.each([
    [{ entities: "sensor.a" }],
    [{ entities: [42] }],
    [{ entities: ["nodot"] }],
    [{ entities: [{ entity: "sensor.a", adapter: "foo" }] }],
    [{ entities: [{ entity: "sensor.a", levels: { x: 9 } }] }],
    [{ entities: [], min_level: 5 }],
    [{ entities: [], max_visible: 0 }],
  ])("rejects %j", (alerts) => {
    expect(() => parseConfig({ entity: "weather.a", alerts })).toThrow();
  });
});
