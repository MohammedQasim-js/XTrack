"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { ArrowUpRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";

import { SidebarNav } from "@/components/layout/sidebar-nav";
import { IconButton } from "@/components/ui/button";
import { GlassNavbar } from "@/components/ui/glass-navbar";
import { XTrackLogo } from "@/components/ui/xtrack-logo";
import { DemoBar } from "@/components/workspace/demo-bar";
import { PreviewStateProvider } from "@/components/workspace/preview-state";
import { WorkspaceUserProvider } from "@/components/workspace/workspace-user-provider";
import { appNavigation } from "@/config/navigation";
import type { AuthenticatedUserDTO } from "@/lib/supabase/auth";
import { cn } from "@/lib/utils";

const SIDEBAR_STORAGE_KEY = "xtrack.sidebar.collapsed";
const sidebarListeners = new Set<() => void>();

function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === SIDEBAR_STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    sidebarListeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getSidebarSnapshot(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

function setSidebarCollapsed(next: boolean) {
  try {
    window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
  } catch {
    // storage can be blocked; keep listeners notified
  }
  sidebarListeners.forEach((listener) => listener());
}

export function AppShell({
  user,
  children,
}: {
  user: AuthenticatedUserDTO;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [lastPathname, setLastPathname] = useState(pathname);
  const collapsed = useSyncExternalStore(
    subscribeSidebar,
    getSidebarSnapshot,
    () => false,
  );

  // Close the mobile drawer if navigation happened outside clicking a nav row.
  if (pathname !== lastPathname) {
    setLastPathname(pathname);
    if (mobileOpen) setMobileOpen(false);
  }

  const toggleCollapsed = () => {
    setSidebarCollapsed(!collapsed);
  };

  const activeItem = appNavigation.find((item) =>
    pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  const ActiveIcon = activeItem?.icon;

  return (
    <WorkspaceUserProvider user={user}>
    <PreviewStateProvider>
      <div
        className={cn(
          "min-h-dvh transition-[padding] duration-300 ease-out motion-reduce:transition-none",
          collapsed ? "lg:pl-[6rem]" : "lg:pl-[18.5rem]",
        )}
      >
        <aside
          aria-label="Workspace sidebar"
          data-collapsed={collapsed || undefined}
          className={cn(
            "xt-glass-sidebar fixed bottom-4 left-4 top-4 z-30 hidden flex-col transition-[width] duration-300 ease-out motion-reduce:transition-none lg:flex",
            collapsed ? "w-[4.75rem] items-center p-2.5" : "w-[17rem] p-4",
          )}
        >
          <SidebarNav
            collapsed={collapsed}
            onToggleCollapse={toggleCollapsed}
          />
        </aside>

        <Dialog.Root open={mobileOpen} onOpenChange={setMobileOpen}>
          <Dialog.Portal>
            <Dialog.Overlay className="xt-glass-overlay fixed inset-0 z-50 lg:hidden" />
            <Dialog.Content className="xt-glass-sidebar xt-mobile-sidebar fixed inset-y-3 left-3 z-50 flex flex-col overflow-hidden p-4 lg:hidden">
              <Dialog.Title className="sr-only">Workspace navigation</Dialog.Title>
              <Dialog.Description className="sr-only">
                Move between XTrack workspace sections.
              </Dialog.Description>
              <div className="mb-1 flex justify-end">
                <IconButton
                  label="Close navigation"
                  icon={<X />}
                  variant="ghost"
                  size="sm"
                  onClick={() => setMobileOpen(false)}
                />
              </div>
              <div className="min-h-0 flex-1">
                <SidebarNav onNavigate={() => setMobileOpen(false)} />
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>

        <div className="flex min-h-dvh flex-col">
          <header className="sticky top-0 z-20 px-4 pt-4 sm:px-6 lg:px-8">
            <GlassNavbar
              as="div"
              className="mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-full px-3 py-2.5 sm:px-4"
            >
              <div className="flex min-w-0 items-center gap-2">
                <IconButton
                  className="lg:hidden"
                  label="Open navigation"
                  icon={<Menu />}
                  variant="ghost"
                  size="sm"
                  onClick={() => setMobileOpen(true)}
                  aria-expanded={mobileOpen}
                  aria-haspopup="dialog"
                />
                <span className="lg:hidden">
                  <XTrackLogo href="/overview" size="sm" />
                </span>
                <span className="hidden items-center gap-2.5 px-2 lg:inline-flex">
                  {ActiveIcon ? (
                    <ActiveIcon
                      aria-hidden="true"
                      className="size-4 text-xtrack-orange"
                    />
                  ) : null}
                  <span className="xt-body-sm font-semibold text-ink">
                    {activeItem?.label ?? "Workspace"}
                  </span>
                  <span aria-hidden="true" className="text-ink-subtle">
                    /
                  </span>
                  <span className="xt-body-sm text-ink-subtle">Workspace</span>
                </span>
              </div>

              <Link
                href="/"
                className="xt-button xt-button-ghost min-h-9 px-3 text-sm"
              >
                <span className="hidden sm:inline">Back to site</span>
                <span className="sm:hidden">Site</span>
                <ArrowUpRight
                  aria-hidden="true"
                  className="size-4 text-ink-subtle"
                />
              </Link>
            </GlassNavbar>
          </header>

          <DemoBar />

          <main id="main-content" className="flex-1">
            {children}
          </main>
        </div>
      </div>
    </PreviewStateProvider>
    </WorkspaceUserProvider>
  );
}
