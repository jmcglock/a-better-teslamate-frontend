"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { CarCard as CarCardData } from "@/lib/db/cars";
import type { Settings } from "@/lib/db/settings";
import { useLive } from "@/lib/live/useLive";
import { parseActiveRoute } from "@/lib/live/snapshot";
import {
  formatDistance, formatDuration, formatEnergy, formatOdometer, formatPct,
  formatPower, formatSinceDuration, formatSpeed, formatTemp, KM_PER_MI, PSI_PER_BAR,
} from "@/lib/format";
import { toneVar, type Tone } from "@/lib/tone";
import Icon, { type IconName } from "./Icon";
import AnimatedNumber from "./AnimatedNumber";
import BatteryBar from "./BatteryBar";
import StateBadge from "./StateBadge";
import MiniMap from "./LazyMiniMap";

function liveNum(v: unknown): number | null {
  return typeof v === "number" ? v : null;
}

function liveStr(v: unknown): string | null {
  return typeof v === "string" && v !== "" && v !== "nil" ? v : null;
}

function liveBool(v: unknown): boolean | null {
  return typeof v === "boolean" ? v : null;
}

function parseLocation(live: Record<string, unknown>): { lat: number | null; lon: number | null } {
  const lat = liveNum(live.latitude);
  const lon = liveNum(live.longitude);
  if (lat !== null && lon !== null) return { lat, lon };
  const raw = live.location;
  if (typeof raw === "string") {
    try {
      const j = JSON.parse(raw) as { latitude?: number; longitude?: number };
      return { lat: liveNum(j.latitude), lon: liveNum(j.longitude) };
    } catch {
      return { lat: null, lon: null };
    }
  }
  return { lat: null, lon: null };
}

function formatHours(h: number | null): string {
  if (h === null) return "–";
  return formatDuration(h * 60);
}

function openParts(
  labels: [string, boolean | null][],
): string | null {
  const open = labels.filter(([, v]) => v === true).map(([n]) => n);
  return open.length ? open.join(", ") : null;
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-panel-2 px-4 py-3 transition-[border-color,background-color] duration-(--dur)">
      <p className="text-[11px] uppercase tracking-[0.14em] text-ink-2">{label}</p>
      <p className="mt-1 font-[family-name:var(--font-cond)] text-xl font-semibold tracking-tight">
        <AnimatedNumber value={value} />
      </p>
      {hint && <p className="mt-0.5 text-xs text-ink-2">{hint}</p>}
    </div>
  );
}

function FactLabel({ tone, icon, children }: { tone: Tone; icon: IconName; children: ReactNode }) {
  return (
    <p className="flex items-center gap-1.5 text-xs text-ink-2">
      <span style={{ color: toneVar(tone) }}><Icon name={icon} className="h-3.5 w-3.5" /></span>
      {children}
    </p>
  );
}

function Flag({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "good" | "warn" | "hot" }) {
  const color =
    tone === "good" ? "var(--tone-good)"
    : tone === "warn" ? "var(--tone-warn)"
    : tone === "hot" ? "var(--tone-bad)"
    : "var(--ink-2)";
  return (
    <span
      className="flag-enter inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs"
      style={{ borderColor: `color-mix(in oklab, ${color} 35%, var(--line))`, color }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
      {children}
    </span>
  );
}

export default function CarCard({ initial, settings }: { initial: CarCardData; settings: Settings }) {
  const { snaps, connected } = useLive();
  const live = snaps[initial.id] ?? {};
  // Re-render each minute so the "parked for" duration stays current.
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60_000);
    return () => clearInterval(id);
  }, []);

  const state = liveStr(live.state) ?? initial.state;
  const soc = liveNum(live.battery_level) ?? initial.batteryLevel;
  const usable = liveNum(live.usable_battery_level) ?? initial.usableBatteryLevel;
  const chargeLimit = liveNum(live.charge_limit_soc);
  const rangeKm =
    settings.preferredRange === "ideal"
      ? liveNum(live.ideal_battery_range_km) ?? initial.idealRangeKm
      : liveNum(live.rated_battery_range_km) ?? initial.ratedRangeKm;
  const estRange = liveNum(live.est_battery_range_km);
  const odo = liveNum(live.odometer) ?? initial.odometerKm;
  const insideTemp = liveNum(live.inside_temp) ?? initial.insideTempC;
  const outsideTemp = liveNum(live.outside_temp) ?? initial.outsideTempC;
  const { lat: liveLat, lon: liveLon } = parseLocation(live);
  const lat = liveLat ?? initial.latitude;
  const lon = liveLon ?? initial.longitude;
  const chargerPower = liveNum(live.charger_power);
  const chargeEnergy = liveNum(live.charge_energy_added);
  const timeToFull = liveNum(live.time_to_full_charge);
  const chargerAmps = liveNum(live.charger_actual_current);
  const chargerVolts = liveNum(live.charger_voltage);
  const chargerPhases = liveNum(live.charger_phases);
  const chargeReq = liveNum(live.charge_current_request);
  const chargeReqMax = liveNum(live.charge_current_request_max);
  const speed = liveNum(live.speed);
  const power = liveNum(live.power);
  const heading = liveNum(live.heading);
  const elevation = liveNum(live.elevation);
  const geofence = liveStr(live.geofence);
  const version = liveStr(live.version);
  const updateVersion = liveStr(live.update_version);
  const shiftState = liveStr(live.shift_state);
  const chargingState = liveStr(live.charging_state);
  const since = liveStr(live.since);
  const color = liveStr(live.exterior_color);
  const wheels = liveStr(live.wheel_type);
  const trim = liveStr(live.trim_badging);
  const spoiler = liveStr(live.spoiler_type);
  const sunRoofState = liveStr(live.sun_roof_state);
  const scheduledCharge = liveStr(live.scheduled_charging_start_time);
  const downloadPerc = liveNum(live.download_perc);
  const installPerc = liveNum(live.install_perc);
  const sunRoofPct = liveNum(live.sun_roof_percent_open);
  const centerDisplay = liveNum(live.center_display_state);

  const locked = liveBool(live.locked);
  const plugged = liveBool(live.plugged_in);
  const sentry = liveBool(live.sentry_mode);
  const climate = liveBool(live.is_climate_on);
  const preconditioning = liveBool(live.is_preconditioning);
  const windowsOpen = liveBool(live.windows_open);
  const doorsOpen = liveBool(live.doors_open);
  const trunkOpen = liveBool(live.trunk_open);
  const frunkOpen = liveBool(live.frunk_open);
  const occupied = liveBool(live.is_user_present);
  const updateAvail = liveBool(live.update_available);
  const chargePortOpen = liveBool(live.charge_port_door_open);
  const healthy = liveBool(live.healthy);
  const sunRoofInstalled = liveBool(live.sun_roof_installed);
  const serviceMode = liveBool(live.service_mode);

  const doorDetail = openParts([
    ["FL", liveBool(live.driver_front_door_open)],
    ["FR", liveBool(live.passenger_front_door_open)],
    ["RL", liveBool(live.driver_rear_door_open)],
    ["RR", liveBool(live.passenger_rear_door_open)],
  ]);
  const windowDetail = openParts([
    ["FL", liveBool(live.driver_front_window_open)],
    ["FR", liveBool(live.passenger_front_window_open)],
    ["RL", liveBool(live.driver_rear_window_open)],
    ["RR", liveBool(live.passenger_rear_window_open)],
  ]);

  const route = parseActiveRoute(live.active_route) ?? (() => {
    const dest = liveStr(live.active_route_destination);
    if (!dest) return null;
    return {
      destination: dest,
      energyAtArrival: null as number | null,
      milesToArrival: null as number | null,
      minutesToArrival: null as number | null,
      trafficMinutesDelay: null as number | null,
      latitude: liveNum(live.active_route_latitude),
      longitude: liveNum(live.active_route_longitude),
      error: null as string | null,
    };
  })();

  const charging =
    state === "charging" ||
    chargingState === "Charging" ||
    chargingState === "Starting" ||
    (plugged === true && (chargerPower ?? 0) > 0);

  const driving = state === "driving" || (speed !== null && speed > 0);

  const displayState = charging ? "charging" : driving ? "driving" : state;

  const tpms = {
    fl: liveNum(live.tpms_pressure_fl),
    fr: liveNum(live.tpms_pressure_fr),
    rl: liveNum(live.tpms_pressure_rl),
    rr: liveNum(live.tpms_pressure_rr),
  };
  const tpmsWarn = {
    fl: liveBool(live.tpms_soft_warning_fl) === true,
    fr: liveBool(live.tpms_soft_warning_fr) === true,
    rl: liveBool(live.tpms_soft_warning_rl) === true,
    rr: liveBool(live.tpms_soft_warning_rr) === true,
  };
  const hasTpms = Object.values(tpms).some((p) => p !== null);
  const anyTpmsWarn = Object.values(tpmsWarn).some(Boolean);
  const tyre = (bar: number | null, warn: boolean) => {
    if (bar === null) return "–";
    const v = settings.unitOfPressure === "psi" ? `${Math.round(bar * PSI_PER_BAR)}` : bar.toFixed(1);
    return warn ? `${v}!` : v;
  };

  const sinceLabel = since
    ? new Date(since).toLocaleString("en-US", {
        month: "short", day: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
      })
    : null;
  const parkedFor =
    !driving && !charging ? formatSinceDuration(since) : null;

  const subtitle = [
    initial.model && `Model ${initial.model}`,
    initial.marketingName ?? trim,
    color,
    wheels,
    spoiler && spoiler !== "None" ? spoiler : null,
  ].filter(Boolean).join(" · ");

  const updateInProgress =
    updateAvail === true &&
    ((downloadPerc !== null && downloadPerc < 100) || (installPerc !== null && installPerc > 0 && installPerc < 100));

  const socDisplay = formatPct(usable ?? soc).replace("%", "");
  const powerHero = chargerPower !== null ? `+${formatPower(chargerPower)}` : "";
  const speedHero = formatSpeed(speed, settings.unitOfLength);

  return (
    <section className="glass-panel overflow-hidden">
      <div className="grid lg:grid-cols-5">
        <div className="flex flex-col p-6 sm:p-8 lg:col-span-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs uppercase tracking-[0.18em] text-ink-2">
                {geofence ?? "Vehicle"}
              </p>
              <h2 className="mt-1 font-[family-name:var(--font-cond)] text-3xl font-semibold tracking-tight sm:text-4xl">
                {initial.name}
              </h2>
              <p className="mt-1 text-sm text-ink-2">{subtitle || "Tesla"}</p>
            </div>
            <div className="flex flex-col items-end gap-2">
              <StateBadge state={displayState} live={connected} />
              {sinceLabel && (
                <p className="text-[11px] text-ink-2">
                  since {sinceLabel}
                  {parkedFor ? ` · ${parkedFor}` : ""}
                </p>
              )}
            </div>
          </div>

          <div className="mt-8 flex flex-wrap items-end gap-x-6 gap-y-2">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-ink-2">Battery</p>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="font-[family-name:var(--font-cond)] text-6xl font-semibold leading-none tracking-tight sm:text-7xl">
                  <AnimatedNumber value={socDisplay} />
                  <span className="text-3xl text-ink-2">%</span>
                </span>
                <div className="pb-1 text-sm text-ink-2">
                  <div>
                    <AnimatedNumber value={formatDistance(rangeKm, settings.unitOfLength, 0)} /> rated
                  </div>
                  {estRange !== null && (
                    <div>
                      <AnimatedNumber value={formatDistance(estRange, settings.unitOfLength, 0)} /> estimated
                    </div>
                  )}
                </div>
              </div>
            </div>
            <div className="ml-auto flex flex-col items-end gap-1 text-right">
              {charging && chargerPower !== null && (
                <p
                  className="charge-glow font-[family-name:var(--font-cond)] text-2xl font-semibold"
                  style={{ color: "var(--state-charging)" }}
                >
                  <AnimatedNumber value={powerHero} />
                </p>
              )}
              {driving && speed !== null && (
                <p
                  className="font-[family-name:var(--font-cond)] text-2xl font-semibold"
                  style={{ color: "var(--state-driving)" }}
                >
                  <AnimatedNumber value={speedHero} />
                </p>
              )}
              {chargeLimit !== null && (
                <p className="text-xs text-ink-2">Charge limit {formatPct(chargeLimit)}</p>
              )}
            </div>
          </div>

          <div className="mt-5">
            <BatteryBar soc={usable ?? soc} state={displayState} chargeLimit={chargeLimit} />
            {soc !== null && usable !== null && soc !== usable && (
              <p className="mt-2 text-xs text-ink-2">
                Displayed {formatPct(soc)} · usable {formatPct(usable)}
              </p>
            )}
          </div>

          <div className="mt-5 flex flex-wrap gap-2">
            {locked === true && <Flag tone="good">Locked</Flag>}
            {locked === false && <Flag tone="warn">Unlocked</Flag>}
            {plugged === true && <Flag tone="good">Plugged in</Flag>}
            {sentry === true && <Flag tone="warn">Sentry</Flag>}
            {climate === true && <Flag>Climate on</Flag>}
            {preconditioning === true && <Flag>Preconditioning</Flag>}
            {windowsOpen === true && (
              <Flag tone="warn">Windows open{windowDetail ? ` (${windowDetail})` : ""}</Flag>
            )}
            {doorsOpen === true && (
              <Flag tone="hot">Doors open{doorDetail ? ` (${doorDetail})` : ""}</Flag>
            )}
            {trunkOpen === true && <Flag tone="warn">Trunk open</Flag>}
            {frunkOpen === true && <Flag tone="warn">Frunk open</Flag>}
            {sunRoofInstalled === true && sunRoofState && sunRoofState !== "closed" && sunRoofState !== "unknown" && (
              <Flag tone="warn">
                Sunroof {sunRoofState}{sunRoofPct !== null ? ` ${Math.round(sunRoofPct)}%` : ""}
              </Flag>
            )}
            {occupied === true && <Flag>Occupied</Flag>}
            {chargePortOpen === true && <Flag>Charge port open</Flag>}
            {shiftState && shiftState !== "P" && <Flag tone="hot">Gear {shiftState}</Flag>}
            {serviceMode === true && <Flag tone="hot">Service mode</Flag>}
            {centerDisplay !== null && centerDisplay > 0 && !driving && <Flag>Display on</Flag>}
            {anyTpmsWarn && <Flag tone="hot">TPMS soft warning</Flag>}
            {updateAvail === true && (
              <Flag tone="warn">{updateVersion ? `Update ${updateVersion}` : "Update available"}</Flag>
            )}
            {healthy === false && <Flag tone="hot">Logger unhealthy</Flag>}
            {!connected && <Flag tone="warn">Live offline</Flag>}
          </div>

          {route && (
            <div className="panel-expand mt-6 rounded-2xl border border-line bg-[color-mix(in_oklab,var(--state-driving)_8%,var(--panel-2))] p-4">
              <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: "var(--state-driving)" }}>
                Navigation
              </p>
              <p className="mt-1 font-[family-name:var(--font-cond)] text-xl font-semibold tracking-tight">
                {route.destination ?? "Destination"}
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Tile
                  label="ETA"
                  value={
                    route.minutesToArrival === null
                      ? "–"
                      : formatDuration(route.minutesToArrival)
                  }
                  hint={
                    route.trafficMinutesDelay && route.trafficMinutesDelay > 0.5
                      ? `+${Math.round(route.trafficMinutesDelay)} min traffic`
                      : undefined
                  }
                />
                <Tile
                  label="Distance"
                  value={
                    route.milesToArrival === null
                      ? "–"
                      : formatDistance(route.milesToArrival * KM_PER_MI, settings.unitOfLength, 1)
                  }
                />
                <Tile
                  label="Arrival SoC"
                  value={route.energyAtArrival === null ? "–" : formatPct(route.energyAtArrival)}
                />
                <Tile
                  label="Arrive with"
                  value={
                    route.energyAtArrival === null || rangeKm === null || (usable ?? soc) === null
                      ? "–"
                      : formatDistance(
                          ((rangeKm / Math.max(usable ?? soc ?? 1, 1)) * route.energyAtArrival),
                          settings.unitOfLength,
                          0,
                        )
                  }
                  hint="approx. from current range"
                />
              </div>
            </div>
          )}

          {scheduledCharge && !charging && (
            <div className="panel-expand mt-6 rounded-2xl border border-line bg-panel-2 p-4">
              <p className="text-[11px] uppercase tracking-[0.16em] text-ink-2">Scheduled charge</p>
              <p className="mt-1 font-[family-name:var(--font-cond)] text-lg font-semibold">
                {new Date(scheduledCharge).toLocaleString("en-US", {
                  weekday: "short", month: "short", day: "numeric",
                  hour: "2-digit", minute: "2-digit", hourCycle: "h23",
                })}
              </p>
            </div>
          )}

          {updateInProgress && (
            <div className="panel-expand mt-6 rounded-2xl border border-line bg-[color-mix(in_oklab,var(--state-updating)_10%,var(--panel-2))] p-4">
              <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: "var(--state-updating)" }}>
                Software update{updateVersion ? ` · ${updateVersion}` : ""}
              </p>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {downloadPerc !== null && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs text-ink-2">
                      <span>Download</span><span>{Math.round(downloadPerc)}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--ink)_10%,transparent)]">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, downloadPerc)}%`, background: "var(--state-updating)" }}
                      />
                    </div>
                  </div>
                )}
                {installPerc !== null && installPerc > 0 && (
                  <div>
                    <div className="mb-1 flex justify-between text-xs text-ink-2">
                      <span>Install</span><span>{Math.round(installPerc)}%</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--ink)_10%,transparent)]">
                      <div
                        className="progress-fill"
                        style={{ width: `${Math.min(100, installPerc)}%`, background: "var(--state-updating)" }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {charging && (
            <div className="panel-expand mt-6 rounded-2xl border border-line bg-[color-mix(in_oklab,var(--state-charging)_8%,var(--panel-2))] p-4">
              <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: "var(--state-charging)" }}>
                Charging session
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Tile label="Power" value={formatPower(chargerPower)} />
                <Tile label="Added" value={formatEnergy(chargeEnergy)} />
                <Tile label="ETA full" value={formatHours(timeToFull)} />
                <Tile
                  label="Charger"
                  value={
                    [chargerAmps !== null ? `${Math.round(chargerAmps)}A` : null, chargerVolts !== null ? `${Math.round(chargerVolts)}V` : null]
                      .filter(Boolean)
                      .join(" · ") || (chargingState ?? "–")
                  }
                  hint={
                    [chargerPhases !== null ? `${chargerPhases}φ` : null, chargeReq !== null ? `req ${chargeReq}A` : null, chargeReqMax !== null ? `max ${chargeReqMax}A` : null]
                      .filter(Boolean)
                      .join(" · ") || undefined
                  }
                />
              </div>
            </div>
          )}

          {driving && (
            <div className="panel-expand mt-6 rounded-2xl border border-line bg-[color-mix(in_oklab,var(--state-driving)_8%,var(--panel-2))] p-4">
              <p className="text-[11px] uppercase tracking-[0.16em]" style={{ color: "var(--state-driving)" }}>
                Driving
              </p>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                <Tile label="Speed" value={formatSpeed(speed, settings.unitOfLength)} />
                <Tile
                  label="Power"
                  value={power === null ? "–" : `${power > 0 ? "+" : ""}${Math.round(power)} kW`}
                />
                <Tile label="Gear" value={shiftState ?? "–"} />
                <Tile label="Heading" value={heading === null ? "–" : `${Math.round(heading)}°`} />
              </div>
            </div>
          )}
        </div>

        <div className="flex flex-col border-t border-line bg-panel-2 lg:col-span-2 lg:border-l lg:border-t-0">
          {lat !== null && lon !== null ? (
            <div className="flex min-h-56 flex-1 flex-col p-3 sm:p-4">
              <div className={`map-live-ring min-h-52 flex-1 ${connected ? "is-live" : ""}`}>
                <MiniMap latitude={lat} longitude={lon} />
              </div>
              <p className="mt-2 font-[family-name:var(--font-mono)] text-[11px] text-ink-2">
                {lat.toFixed(5)}, {lon.toFixed(5)}
                {elevation !== null ? ` · ${Math.round(elevation)} m` : ""}
              </p>
            </div>
          ) : (
            <div className="flex min-h-56 flex-1 items-center justify-center p-6 text-sm text-ink-2">
              Location unavailable
            </div>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-px border-t border-line bg-line sm:grid-cols-3 lg:grid-cols-6">
        <div className="bg-panel px-4 py-4">
          <FactLabel tone="drive" icon="gauge">Odometer</FactLabel>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-lg font-semibold">
            <AnimatedNumber value={formatOdometer(odo, settings.unitOfLength)} />
          </p>
        </div>
        <div className="bg-panel px-4 py-4">
          <FactLabel tone="climate" icon="thermometer">Cabin</FactLabel>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-lg font-semibold">
            <AnimatedNumber value={formatTemp(insideTemp, settings.unitOfTemperature)} />
          </p>
        </div>
        <div className="bg-panel px-4 py-4">
          <FactLabel tone="climate" icon="thermometer">Outside</FactLabel>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-lg font-semibold">
            <AnimatedNumber value={formatTemp(outsideTemp, settings.unitOfTemperature)} />
          </p>
        </div>
        <div className="bg-panel px-4 py-4">
          <FactLabel tone="efficiency" icon="chart">Software</FactLabel>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-lg font-semibold">{version ?? "–"}</p>
        </div>
        <div className="bg-panel px-4 py-4">
          <FactLabel tone="charge-ac" icon="bolt">Charge limit</FactLabel>
          <p className="mt-1 font-[family-name:var(--font-cond)] text-lg font-semibold">
            <AnimatedNumber value={formatPct(chargeLimit)} />
          </p>
        </div>
        <div className="bg-panel px-4 py-4">
          <FactLabel tone={anyTpmsWarn ? "bad" : "battery"} icon="car">Tires{hasTpms ? ` (${settings.unitOfPressure})` : ""}</FactLabel>
          <p className={`mt-1 font-[family-name:var(--font-cond)] text-sm font-semibold leading-snug ${anyTpmsWarn ? "text-[color:var(--accent)]" : ""}`}>
            {hasTpms ? (
              <>
                <span className="block">FL {tyre(tpms.fl, tpmsWarn.fl)} · FR {tyre(tpms.fr, tpmsWarn.fr)}</span>
                <span className="block">RL {tyre(tpms.rl, tpmsWarn.rl)} · RR {tyre(tpms.rr, tpmsWarn.rr)}</span>
              </>
            ) : (
              "–"
            )}
          </p>
        </div>
      </div>
    </section>
  );
}
