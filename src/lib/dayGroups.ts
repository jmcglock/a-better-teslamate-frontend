export type DayGroup<T> = {
  day: string;
  items: T[];
  /** False when the day may continue on another page, so its sums would be short. */
  complete: boolean;
};

const localDay = (iso: string) => new Date(iso).toLocaleDateString("en-CA");

/** Groups newest-first history rows by local calendar day. */
export function groupByDay<T extends { startDate: string }>(
  items: readonly T[],
  { page, hasMore }: { page: number; hasMore: boolean },
): DayGroup<T>[] {
  const groups: DayGroup<T>[] = [];
  for (const item of items) {
    const day = localDay(item.startDate);
    const last = groups.at(-1);
    if (last?.day === day) last.items.push(item);
    else groups.push({ day, items: [item], complete: true });
  }
  if (groups.length > 0) {
    if (page > 1) groups[0].complete = false;
    if (hasMore) groups[groups.length - 1].complete = false;
  }
  return groups;
}

export function dayLabel(day: string, now: Date = new Date()): string {
  const date = new Date(`${day}T12:00:00`);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (day === now.toLocaleDateString("en-CA")) return "Today";
  if (day === yesterday.toLocaleDateString("en-CA")) return "Yesterday";
  return date.toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric",
    year: date.getFullYear() === now.getFullYear() ? undefined : "numeric",
  });
}

export function sumOf<T>(items: readonly T[], pick: (item: T) => number | null): number {
  return items.reduce((sum, item) => sum + (pick(item) ?? 0), 0);
}
