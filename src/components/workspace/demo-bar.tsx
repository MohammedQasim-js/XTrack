"use client";

import { ShieldCheck } from "lucide-react";

import { PreviewStateControl } from "@/components/workspace/preview-state";

/**
 * Sits under the workspace top bar. Reflects the authenticated Supabase
 * workspace status and holds the ready/loading/error state preview control.
 */
export function DemoBar() {
  return (
    <div className="px-4 pt-3 sm:px-6 lg:px-8">
      <div className="xt-glass xt-glass-subtle mx-auto flex max-w-7xl flex-col gap-3 rounded-2xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-xtrack-primary/45 bg-xtrack-primary/18 text-xtrack-orange">
            <ShieldCheck aria-hidden="true" className="size-4" />
          </span>
          <p className="xt-caption min-w-0 text-ink-muted">
            <span className="font-semibold text-ink">Private workspace.</span>{" "}
            Records and documents are scoped strictly to your authenticated
            account with Row Level Security.
          </p>
        </div>
        <div className="shrink-0 sm:pl-2">
          <PreviewStateControl />
        </div>
      </div>
    </div>
  );
}
