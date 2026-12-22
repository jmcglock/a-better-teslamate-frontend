export type Tone =
  | "drive" | "charge-ac" | "charge-dc" | "battery" | "efficiency" | "cost" | "climate"
  | "regen" | "sleep" | "offline" | "good" | "warn" | "bad";

export const toneVar = (tone: Tone): string => `var(--tone-${tone})`;

/** Up to the median is good, up to 20% over is a warning, above that is bad. */
export function efficiencyTone(whPerKm: number | null, medianWhPerKm: number | null): Tone | null {
  if (whPerKm === null || medianWhPerKm === null || medianWhPerKm <= 0) return null;
  const ratio = whPerKm / medianWhPerKm;
  if (ratio <= 1) return "good";
  return ratio <= 1.2 ? "warn" : "bad";
}

export function efficiencyNote(whPerKm: number | null, medianWhPerKm: number | null): string | null {
  if (whPerKm === null || medianWhPerKm === null || medianWhPerKm <= 0) return null;
  const pct = Math.round((whPerKm / medianWhPerKm - 1) * 100);
  if (pct === 0) return "same as your median";
  return `${Math.abs(pct)}% ${pct > 0 ? "above" : "below"} your median`;
}
