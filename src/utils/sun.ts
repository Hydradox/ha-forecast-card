/** Sunrise and sunset from HA's Sun integration (`sun.*`) or any entity with a timestamp state (Sun2...). Pure: no DOM, fully testable. */
import type { HassEntity } from "../types/ha";
import type { Slot } from "./forecast-view";

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

export interface SunTimes {
  /** Next sunrise / sunset (ms). Only the next of each is known, so later days are extrapolated by 24 h. */
  rising?: number;
  setting?: number;
  /** Sun above the horizon right now. */
  isUp?: boolean;
}

export type SunEventKind = "sunrise" | "sunset";

export interface SunEvent {
  kind: SunEventKind;
  time: number;
  /** Position in columns from the left edge of the chart (a slot centre is `index + 0.5`). */
  position: number;
}

/** Next sunrise or sunset is never further than a day away; beyond this the value is stale or polar. */
const MAX_DISTANCE_MS = 26 * HOUR_MS;

const timestamp = (value: unknown, now: number): number | undefined => {
  if (typeof value !== "string") return undefined;
  const time = Date.parse(value);
  return Number.isFinite(time) && Math.abs(time - now) <= MAX_DISTANCE_MS ? time : undefined;
};

/**
 * Reads `next_rising`, `next_setting` and the horizon state. An event more than 26 h from `now` is dropped:
 * in polar day or night it is weeks away, and repeating it every 24 h would invent sunrises. Then only the
 * horizon state remains, which is right for the whole chart. `undefined` when nothing usable is left.
 */
export function readSun(entity: HassEntity | undefined, now: number = Date.now()): SunTimes | undefined {
  if (!entity) return undefined;
  const rising = timestamp(entity.attributes.next_rising, now);
  const setting = timestamp(entity.attributes.next_setting, now);
  const isUp = entity.state === "above_horizon" ? true : entity.state === "below_horizon" ? false : undefined;
  if (rising === undefined && setting === undefined && isUp === undefined) return undefined;
  return { rising, setting, isUp };
}

/** Entities the sun data may come from. `rising` and `setting` take precedence over `sun`. */
export interface SunSources {
  sun?: HassEntity;
  rising?: HassEntity;
  setting?: HassEntity;
}

/** The state of a timestamp entity (Sun2 `sensor.*_next_rising`, a template sensor...), if it is a usable time. */
const stateTime = (entity: HassEntity | undefined, now: number): number | undefined => timestamp(entity?.state, now);

/**
 * Combines the Sun integration entity with dedicated sunrise and sunset entities, which override its values.
 * This is what lets integrations other than `sun` (Home Assistant allows only one Sun entity) feed the card.
 */
export function readSunSources(sources: SunSources, now: number = Date.now()): SunTimes | undefined {
  const base = readSun(sources.sun, now);
  const rising = stateTime(sources.rising, now) ?? base?.rising;
  const setting = stateTime(sources.setting, now) ?? base?.setting;
  if (rising === undefined && setting === undefined && base?.isUp === undefined) return undefined;
  return { rising, setting, isUp: base?.isUp };
}

/** Whether `next` and `previous` differ in what the card draws (the sun entity also updates its elevation every minute). */
export function sunChanged(previous: HassEntity | undefined, next: HassEntity | undefined): boolean {
  if (previous === next) return false;
  const keys = ["next_rising", "next_setting"] as const;
  return previous?.state !== next?.state || keys.some((key) => previous?.attributes[key] !== next?.attributes[key]);
}

const mod = (value: number, period: number): number => ((value % period) + period) % period;

/**
 * Whether the sun is up at `time`. The next sunrise and sunset repeat every 24 h (a few minutes of drift
 * across a day is invisible at hourly resolution). With fewer, the horizon state decides (see `readSun`).
 */
export function isDaytimeAt(sun: SunTimes, time: number): boolean | undefined {
  const { rising, setting, isUp } = sun;
  if (rising === undefined || setting === undefined) {
    // One event left (the other is far away or missing): the state holds until it, and flips after.
    const next = rising ?? setting;
    if (isUp === undefined) return undefined;
    return next === undefined || time < next ? isUp : !isUp;
  }
  // Night starts at a sunset and lasts until the next sunrise.
  return mod(time - setting, DAY_MS) >= mod(rising - setting, DAY_MS);
}

/**
 * Fills `isDaytime` so a clear hour after sunset shows the moon; recorded hours are filled too. With `override`
 * (sun data the user configured) it replaces the provider's own value; otherwise entries that carry one keep it
 * and only the missing ones (most hourly providers leave it out) are filled.
 */
export function withDaylight(slots: readonly Slot[], sun: SunTimes | undefined, override = false): Slot[] {
  if (!sun) return [...slots];
  return slots.map((slot) => {
    if ((!override && slot.isDaytime !== undefined) || !Number.isFinite(slot.start)) return slot;
    const daytime = slot.isCurrent && sun.isUp !== undefined ? sun.isUp : isDaytimeAt(sun, slot.start!);
    return daytime === undefined ? slot : { ...slot, isDaytime: daytime };
  });
}

/**
 * Sunrise and sunset inside the hourly chart, recorded hours included. The Sun integration only gives the next
 * of each, so the same times are repeated every 24 h backwards and forwards (the drift from one day to the next
 * is a minute or two) to cover wide charts. `position` is fractional, so the marker sits at the real minute.
 */
export function sunEvents(slots: readonly Slot[], sun: SunTimes | undefined): SunEvent[] {
  if (!sun) return [];
  const timed = slots.filter((slot) => Number.isFinite(slot.start));
  if (!timed.length) return [];
  const first = Math.min(...timed.map((slot) => slot.start!));
  const last = Math.max(...timed.map((slot) => slot.start!)) + HOUR_MS;
  const events: SunEvent[] = [];
  const candidates: [SunEventKind, number | undefined][] = [["sunrise", sun.rising], ["sunset", sun.setting]];
  for (const [kind, base] of candidates) {
    if (base === undefined) continue;
    for (let time = base + Math.ceil((first - base) / DAY_MS) * DAY_MS; time < last; time += DAY_MS) {
      const index = slots.findIndex((slot) => Number.isFinite(slot.start) && time >= slot.start! && time < slot.start! + HOUR_MS);
      if (index >= 0) events.push({ kind, time, position: index + 0.5 + (time - slots[index].start!) / HOUR_MS });
    }
  }
  return events.sort((a, b) => a.time - b.time);
}

/** Conditions that have a night look: a clear sky shows the moon, a partly cloudy one a moon behind a cloud. */
const NIGHT_VARIANT: Readonly<Record<string, string>> = { sunny: "clear-night", partlycloudy: "partlycloudy-night" };

/** `condition`, or its night variant when it is known to be night (`isDaytime === false`). Unknown daylight keeps the day look. */
export function nightCondition(condition: string | undefined, isDaytime: boolean | undefined): string | undefined {
  return condition && isDaytime === false ? (NIGHT_VARIANT[condition] ?? condition) : condition;
}

/** Whether the sun is up at `now`, from `sun.isUp` when known, otherwise from its events. `undefined` when unknown. */
export function isDaytimeNow(sun: SunTimes | undefined, now: number): boolean | undefined {
  return sun ? (sun.isUp ?? isDaytimeAt(sun, now)) : undefined;
}

/** Enough to tell day from night: the horizon state, or both events (one event alone says nothing about the other side). */
export const canTellDaylight = (sun: SunTimes | undefined): sun is SunTimes =>
  !!sun && (sun.isUp !== undefined || (sun.rising !== undefined && sun.setting !== undefined));

const RAD = Math.PI / 180;
const UNIX_EPOCH_JD = 2440587.5;
const J2000 = 2451545;

/** Sun on one solar day: rise and set (ms), or `always` when it never sets (true) or never rises (false). */
interface SolarDay {
  rise?: number;
  set?: number;
  always?: boolean;
}

/** NOAA "sunrise equation" for solar day `n` (days since J2000 at the given longitude). Accurate to about a minute. */
function solarDay(n: number, latitude: number, longitude: number): SolarDay {
  const mean = n - longitude / 360;
  const anomaly = (357.5291 + 0.98560028 * mean) % 360;
  const center = 1.9148 * Math.sin(anomaly * RAD) + 0.02 * Math.sin(2 * anomaly * RAD) + 0.0003 * Math.sin(3 * anomaly * RAD);
  const lambda = (anomaly + center + 180 + 102.9372) % 360;
  const transit = J2000 + mean + 0.0053 * Math.sin(anomaly * RAD) - 0.0069 * Math.sin(2 * lambda * RAD);
  const sinDeclination = Math.sin(lambda * RAD) * Math.sin(23.4397 * RAD);
  const cosDeclination = Math.sqrt(1 - sinDeclination ** 2);
  // -0.833°: the sun's upper limb at the horizon, refraction included.
  const cosHour = (Math.sin(-0.833 * RAD) - Math.sin(latitude * RAD) * sinDeclination) / (Math.cos(latitude * RAD) * cosDeclination);
  if (cosHour < -1) return { always: true };
  if (cosHour > 1) return { always: false };
  const half = Math.acos(cosHour) / (2 * Math.PI);
  const ms = (jd: number) => (jd - UNIX_EPOCH_JD) * DAY_MS;
  return { rise: ms(transit - half), set: ms(transit + half) };
}

/**
 * Sun times worked out from coordinates alone, for when no sun entity is available. Same shape as `readSun`:
 * the next sunrise and sunset (dropped when more than 26 h away, as in polar day or night) and the horizon state.
 * A few trigonometric calls, so it is cheap to run on every render.
 */
export function solarTimes(latitude: unknown, longitude: unknown, now: number = Date.now()): SunTimes | undefined {
  if (typeof latitude !== "number" || typeof longitude !== "number" || !Number.isFinite(latitude + longitude)) return undefined;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return undefined;
  const today = Math.ceil((now / DAY_MS) + UNIX_EPOCH_JD - J2000 + 0.0008);
  const days = [-2, -1, 0, 1, 2].map((offset) => solarDay(today + offset, latitude, longitude));
  const events = days
    .flatMap((day) => [day.rise === undefined ? undefined : { time: day.rise, up: true }, day.set === undefined ? undefined : { time: day.set, up: false }])
    .filter((event): event is { time: number; up: boolean } => !!event)
    .sort((a, b) => a.time - b.time);
  const last = events.filter((event) => event.time <= now).at(-1);
  const isUp = last ? last.up : days[2].always;
  const next = (up: boolean) => events.find((event) => event.up === up && event.time > now && event.time - now <= MAX_DISTANCE_MS)?.time;
  const rising = next(true);
  const setting = next(false);
  if (isUp === undefined && rising === undefined && setting === undefined) return undefined;
  return { rising, setting, isUp };
}

/**
 * The sun data that decides day or night, from the most to the least specific source: the entities chosen in the
 * config, Home Assistant's own `sun.sun`, then the Home Assistant coordinates. The first one that can tell wins.
 */
export function daylightSun(
  sources: SunSources,
  fallback: { sun?: HassEntity; latitude?: unknown; longitude?: unknown },
  now: number = Date.now(),
): SunTimes | undefined {
  const explicit = readSunSources(sources, now);
  if (canTellDaylight(explicit)) return explicit;
  const home = readSun(fallback.sun, now);
  if (canTellDaylight(home)) return home;
  const computed = solarTimes(fallback.latitude, fallback.longitude, now);
  return canTellDaylight(computed) ? computed : undefined;
}
