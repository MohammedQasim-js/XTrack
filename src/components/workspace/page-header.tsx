import type { ReactNode } from "react";

interface WorkspacePageHeaderProps {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}

/** Shared page header for every workspace destination. Renders the page h1. */
export function WorkspacePageHeader({
  eyebrow,
  title,
  description,
  actions,
}: WorkspacePageHeaderProps) {
  return (
    <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl">
        {eyebrow ? (
          <p className="xt-eyebrow mb-3 text-xtrack-orange">{eyebrow}</p>
        ) : null}
        <h1 className="xt-heading-2">{title}</h1>
        {description ? (
          <p className="xt-body mt-3 text-ink-muted">{description}</p>
        ) : null}
      </div>
      {actions ? (
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          {actions}
        </div>
      ) : null}
    </header>
  );
}
