"use client";

import { Database } from "lucide-react";

import { PreviewStateControl } from "@/components/workspace/preview-state";
import { DEMO_NOTICE } from "@/lib/demo/data";

/**
 * Sits under the workspace top bar. It marks the sample records as demo data
 * and holds the control that previews loading and error states.
 */
export function DemoBar() {
  return (
    <div className="px-4 pt-3 sm:px-6 lg:px-8">
      <div className="xt-glass xt-glass-subtle mx-auto flex max-w-7xl flex-col gap-3 rounded-2xl px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="flex min-w-0 items-start gap-3">
          <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-xtrack-orange/40 bg-xtrack-orange/12 text-xtrack-orange">
            <Database aria-hidden="true" className="size-4" />
          </span>
          <p className="xt-caption min-w-0 text-ink-muted">
            <span className="font-semibold text-ink">Demo data.</span>{" "}
            {DEMO_NOTICE}
          </p>
        </div>
        <div className="shrink-0 sm:pl-2">
          <PreviewStateControl />
        </div>
      </div>
    </div>
  );
}
