import type { ReactNode } from "react";

export default function PageHeader({
  title,
  subtitle,
  titleAction,
  children,
  className = "mb-4",
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  titleAction?: ReactNode;
  children?: ReactNode;
  className?: string;
}) {
  const heading = (
    <h1 className="font-[family-name:var(--font-cond)] text-2xl font-semibold tracking-tight">{title}</h1>
  );
  return (
    <div className={`flex flex-wrap items-end justify-between gap-3 ${className}`}>
      <div>
        {titleAction ? (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            {heading}
            {titleAction}
          </div>
        ) : (
          heading
        )}
        {subtitle && <p className="mt-1 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {children}
    </div>
  );
}
