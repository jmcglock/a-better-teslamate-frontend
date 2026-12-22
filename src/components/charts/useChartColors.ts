"use client";

import { useEffect, useState } from "react";

const VARS = {
  drive: "--tone-drive",
  ac: "--tone-charge-ac",
  dc: "--tone-charge-dc",
  battery: "--tone-battery",
  efficiency: "--tone-efficiency",
  cost: "--tone-cost",
  climate: "--tone-climate",
  regen: "--tone-regen",
  sleep: "--tone-sleep",
  offline: "--tone-offline",
  good: "--tone-good",
  warn: "--tone-warn",
  bad: "--tone-bad",
  ink2: "--ink-2",
  line: "--line",
} as const;

export type ChartColors = Record<keyof typeof VARS, string>;

const KEYS = Object.keys(VARS) as (keyof typeof VARS)[];
const build = (value: (key: keyof typeof VARS) => string) =>
  Object.fromEntries(KEYS.map((key) => [key, value(key)])) as ChartColors;

/** SVG presentation attributes honor these, so charts follow the theme without a hydration swap. */
export const chartColor: ChartColors = build((key) => `var(${VARS[key]})`);

const DARK_DRIVE = "#4da3ff";

function read(): ChartColors {
  const style = getComputedStyle(document.documentElement);
  return build((key) => style.getPropertyValue(VARS[key]).trim() || DARK_DRIVE);
}

/** Resolved colors, for canvas and WebGL where CSS variables do not work. */
export function useChartColors(): ChartColors {
  const [colors, setColors] = useState<ChartColors>(() => build(() => DARK_DRIVE));
  useEffect(() => {
    const apply = () => {
      const next = read();
      setColors((prev) => (KEYS.every((key) => prev[key] === next[key]) ? prev : next));
    };
    apply();
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);
  return colors;
}
