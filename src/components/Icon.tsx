const PATHS = {
  car: "M2 9.5 3.4 5.6A1.6 1.6 0 0 1 4.9 4.5h6.2a1.6 1.6 0 0 1 1.5 1.1L14 9.5v3h-2v-1.2H4v1.2H2zM2 9h12M4.5 10.2h1M10.5 10.2h1",
  route: "M4 12.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM12 6.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM5.5 11H10a2 2 0 0 0 0-4H6a2 2 0 0 1 0-4h2",
  bolt: "M9 1.5 3.5 9H8l-1 5.5L12.5 7H8z",
  battery: "M2 5h10.5v6H2zM12.5 7H14v2h-1.5M4.5 7v2M7 7v2",
  leaf: "M3 13C3 6 7 3 13.5 3 13.5 9.5 10.5 12.5 5 11.5M3 13c1.5-3 3.5-5 6.5-6.5",
  coin: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM9.8 6C9.3 5.3 6.3 5 6.3 6.6c0 1.7 3.5 1 3.5 2.8C9.8 11 6.6 10.7 6.100 10M8 4.3v7.4",
  thermometer: "M6.5 9V3.5a1.5 1.5 0 0 1 3 0V9a3 3 0 1 1-3 0zM8 7v4",
  clock: "M8 14A6 6 0 1 0 8 2a6 6 0 0 0 0 12zM8 4.8V8l2.2 1.5",
  gauge: "M2.5 12a6 6 0 1 1 11 0M8 9.5l2.5-3",
  moon: "M13 9.5A5.5 5.5 0 0 1 6.5 3 5.5 5.5 0 1 0 13 9.5z",
  chart: "M2.5 13.5h11M4.5 11V8M8 11V3.5M11.5 11V6",
  pin: "M8 14s4.5-4 4.5-7.5a4.5 4.5 0 0 0-9 0C3.5 10 8 14 8 14zM8 8a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z",
  menu: "M2.5 4.5h11M2.5 8h11M2.5 11.5h11",
  close: "M3.5 3.5l9 9M12.5 3.5l-9 9",
} as const;

export type IconName = keyof typeof PATHS;

export default function Icon({ name, className = "h-4 w-4" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden viewBox="0 0 16 16" className={className} fill="none"
      stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}
