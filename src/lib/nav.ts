import type { Tone } from "./tone";

export type NavLink = { href: string; label: string };
export type NavGroup = { label: string; tone: Tone; links: NavLink[] };

export const vehicle: NavLink = { href: "/", label: "Vehicle" };

export const groups: NavGroup[] = [
  {
    label: "Driving",
    tone: "drive",
    links: [
      { href: "/drives", label: "Drives" },
      { href: "/routes", label: "Routes" },
      { href: "/calendar", label: "Calendar" },
      { href: "/timeline", label: "Timeline" },
      { href: "/places", label: "Places" },
    ],
  },
  {
    label: "Charging",
    tone: "charge-ac",
    links: [
      { href: "/charges", label: "Charges" },
      { href: "/costs", label: "Costs" },
      { href: "/charge-lab", label: "Charge lab" },
      { href: "/energy", label: "Energy" },
    ],
  },
  {
    label: "Insights",
    tone: "efficiency",
    links: [
      { href: "/stats", label: "Stats" },
      { href: "/battery", label: "Battery" },
      { href: "/usage", label: "Usage" },
      { href: "/planner", label: "Trip planner" },
      { href: "/updates", label: "Updates" },
    ],
  },
];

/** Pages that share one menu entry, keyed by that entry's href. */
export const tabs: Record<string, NavLink[]> = {
  "/stats": [
    { href: "/stats", label: "Overview" },
    { href: "/stats/efficiency", label: "Efficiency" },
  ],
  "/battery": [
    { href: "/battery", label: "Health" },
    { href: "/battery/stress", label: "Stress" },
  ],
  "/updates": [
    { href: "/updates", label: "History" },
    { href: "/updates/impact", label: "Impact" },
  ],
};

export function tabsFor(pathname: string): NavLink[] | null {
  return Object.values(tabs).find((list) => list.some((tab) => tab.href === pathname)) ?? null;
}

const allHrefs = [vehicle.href, ...groups.flatMap((g) => g.links.map((l) => l.href))];

/** Longest matching href wins, so nested menu entries do not light up their parent. */
export function activeHref(pathname: string): string | null {
  if (pathname === "/") return "/";
  let best: string | null = null;
  for (const href of allHrefs) {
    if (href === "/") continue;
    if (pathname === href || pathname.startsWith(`${href}/`)) {
      if (!best || href.length > best.length) best = href;
    }
  }
  return best;
}

/** The color of the menu section a page belongs to; null for the dashboard and unknown paths. */
export function sectionTone(pathname: string): Tone | null {
  const href = activeHref(pathname);
  if (!href) return null;
  return groups.find((g) => g.links.some((l) => l.href === href))?.tone ?? null;
}
