import Link from "next/link";
import LinkPending from "./LinkPending";

export default function FilterPills({
  options,
  active,
  hrefFor,
}: {
  options: readonly { key: string; label: string }[];
  active: string;
  hrefFor: (key: string) => string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map((option) => {
        const on = option.key === active;
        return (
          <Link
            key={option.key}
            href={hrefFor(option.key)}
            aria-current={on ? "page" : undefined}
            className={`pressable relative inline-flex min-h-9 items-center rounded-full px-3.5 text-sm pointer-coarse:min-h-11 ${
              on ? "bg-accent text-white" : "border border-line text-ink-2 hover:text-ink"
            }`}
          >
            {option.label}
            <LinkPending />
          </Link>
        );
      })}
    </div>
  );
}
