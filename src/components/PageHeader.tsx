import type { ReactNode } from "react";
import PageTitle from "./PageTitle";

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
  const heading = <PageTitle>{title}</PageTitle>;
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
