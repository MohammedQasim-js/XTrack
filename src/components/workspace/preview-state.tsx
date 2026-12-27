"use client";

import { ChevronDown, RefreshCw } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from "react";

import { SecondaryButton } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/error-state";
import { PageContainer } from "@/components/ui/page-container";
import { cn } from "@/lib/utils";

export type PreviewView = "ready" | "loading" | "error";

const STORAGE_KEY = "xtrack.preview-view";
const previewListeners = new Set<() => void>();

function subscribePreviewView(listener: () => void) {
  previewListeners.add(listener);
  return () => {
    previewListeners.delete(listener);
  };
}

function getPreviewViewSnapshot(): PreviewView {
  try {
    const stored = window.sessionStorage.getItem(STORAGE_KEY);
    if (isPreviewView(stored)) return stored;
  } catch {
    // session storage can be blocked; the default ready view still works
  }
  return "ready";
}

interface PreviewStateValue {
  view: PreviewView;
  setView: (view: PreviewView) => void;
}

const PreviewStateContext = createContext<PreviewStateValue | null>(null);

function isPreviewView(value: string | null): value is PreviewView {
  return value === "ready" || value === "loading" || value === "error";
}

/**
 * Lets the preview switch every workspace page between its ready content, a
 * loading skeleton, and an error state. The switch changes local UI state
 * only. It never touches data.
 */
export function PreviewStateProvider({ children }: { children: ReactNode }) {
  const view = useSyncExternalStore(
    subscribePreviewView,
    getPreviewViewSnapshot,
    () => "ready" as PreviewView,
  );

  const setView = useCallback((next: PreviewView) => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
    previewListeners.forEach((listener) => listener());
  }, []);

  const value = useMemo(() => ({ view, setView }), [view, setView]);

  return (
    <PreviewStateContext.Provider value={value}>
      {children}
    </PreviewStateContext.Provider>
  );
}

export function usePreviewState(): PreviewStateValue {
  const context = useContext(PreviewStateContext);
  if (!context) {
    throw new Error("usePreviewState must be used inside PreviewStateProvider");
  }
  return context;
}

const VIEW_OPTIONS: Array<{ value: PreviewView; label: string }> = [
  { value: "ready", label: "Ready · sample data" },
  { value: "loading", label: "Loading skeleton" },
  { value: "error", label: "Error state" },
];

/** Select in the demo bar that previews the loading and error states. */
export function PreviewStateControl() {
  const { view, setView } = usePreviewState();

  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="preview-view"
        className="xt-meta hidden text-ink-subtle sm:inline"
      >
        Preview state
      </label>
      <div className="relative">
        <select
          id="preview-view"
          className="xt-select min-h-9 py-1.5 pl-3 pr-8 text-xs"
          value={view}
          onChange={(event) => setView(event.target.value as PreviewView)}
        >
          {VIEW_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-2.5 top-1/2 size-3.5 -translate-y-1/2 text-ink-subtle"
        />
      </div>
    </div>
  );
}

const skeletonPanels = [
  { title: "64%", rows: ["100%", "84%", "72%"] },
  { title: "52%", rows: ["92%", "76%", "58%"] },
];

/** Page-shaped skeleton used while the preview state is set to Loading. */
export function WorkspaceSkeleton({ className }: { className?: string }) {
  return (
    <PageContainer
      size="wide"
      className={cn("py-6 sm:py-8", className)}
    >
      <div role="status" aria-live="polite">
        <span className="sr-only">Loading workspace view</span>
        <div aria-hidden="true">
        <div className="xt-skeleton h-3 w-28" />
        <div className="xt-skeleton mt-4 h-8 w-full max-w-md rounded-lg" />
        <div className="xt-skeleton mt-3 h-4 w-full max-w-xl" />

        <div className="mt-7 grid grid-cols-2 gap-4 xl:grid-cols-4">
          {[0, 1, 2, 3].map((tile) => (
            <div
              key={tile}
              className="xt-glass xt-glass-subtle flex flex-col gap-4 p-5"
            >
              <div className="flex items-center gap-3">
                <div className="xt-skeleton size-9 rounded-xl" />
                <div className="xt-skeleton h-3 w-24" />
              </div>
              <div className="xt-skeleton h-8 w-20 rounded-lg" />
              <div className="xt-skeleton h-3 w-32" />
            </div>
          ))}
        </div>

        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          {skeletonPanels.map((panel, index) => (
            <div key={index} className="xt-glass xt-glass-subtle p-5 sm:p-6">
              <div className="xt-skeleton h-4" style={{ width: panel.title }} />
              <div className="mt-6 space-y-4">
                {panel.rows.map((width, rowIndex) => (
                  <div key={rowIndex} className="flex items-center gap-3">
                    <div className="xt-skeleton size-9 rounded-xl" />
                    <div className="min-w-0 flex-1 space-y-2">
                      <div
                        className="xt-skeleton h-3"
                        style={{ width }}
                      />
                      <div className="xt-skeleton h-2.5 w-1/2" />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        </div>
      </div>
    </PageContainer>
  );
}

/**
 * Wraps page content. With the preview state on "ready" it renders the page.
 * On "loading" it shows a skeleton. On "error" it shows an error panel with a
 * retry action that returns to the ready view. No data is changed.
 */
export function WorkspaceStateGate({
  children,
  skeleton,
}: {
  children: ReactNode;
  skeleton?: ReactNode;
}) {
  const { view, setView } = usePreviewState();

  if (view === "loading") {
    return <>{skeleton ?? <WorkspaceSkeleton />}</>;
  }

  if (view === "error") {
    return (
      <PageContainer size="wide" className="py-6 sm:py-8">
        <ErrorState
          title="We could not load this workspace view"
          description="This is the preview error state. No data was changed. Use Try again to return to the sample view, or check the preview state switch in the demo bar."
          action={
            <SecondaryButton
              icon={<RefreshCw />}
              onClick={() => setView("ready")}
            >
              Try again
            </SecondaryButton>
          }
        />
      </PageContainer>
    );
  }

  return <>{children}</>;
}
