import Link from "next/link";
import LinkPending from "./LinkPending";

export default function Pagination({
  page,
  hasMore,
  label,
  hrefFor,
}: {
  page: number;
  hasMore: boolean;
  label: string | null;
  hrefFor: (page: number) => string;
}) {
  if (!label && page <= 1 && !hasMore) return null;
  return (
    <nav aria-label="Pagination" className="mt-4 flex flex-wrap items-center gap-3 text-sm">
      {page > 1 && <Link className="pressable relative pr-3 text-ink-2 hover:text-ink" href={hrefFor(page - 1)}>← Newer<LinkPending /></Link>}
      {hasMore && <Link className="pressable relative pr-3 text-ink-2 hover:text-ink" href={hrefFor(page + 1)}>Older →<LinkPending /></Link>}
      {label && <span className="ml-auto font-[family-name:var(--font-mono)] text-xs text-ink-2">{label}</span>}
    </nav>
  );
}
