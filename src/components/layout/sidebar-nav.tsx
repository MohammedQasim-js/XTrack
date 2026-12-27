"use client";

import { LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { signOutAction } from "@/app/actions/auth";
import { IconButton } from "@/components/ui/button";
import { XTrackLogo } from "@/components/ui/xtrack-logo";
import { useWorkspaceUser } from "@/components/workspace/workspace-user-provider";
import { appNavigation } from "@/config/navigation";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/types";

function isActivePath(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavRow({
  item,
  active,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  active: boolean;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const Icon = item.icon;

  return (
    <li>
      <Link
        href={item.href}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        title={collapsed ? item.label : undefined}
        className={cn(
          "relative flex items-center rounded-2xl border text-sm transition-colors duration-200",
          collapsed ? "justify-center px-0 py-3" : "gap-3 px-3.5 py-3",
          active
            ? "border-xtrack-primary/50 bg-xtrack-primary/25 text-ink shadow-[inset_0_1px_0_rgb(255_255_255/0.1)]"
            : "border-transparent text-ink-muted hover:bg-white/[0.06] hover:text-ink",
        )}
      >
        {active ? (
          <span
            aria-hidden="true"
            className="absolute left-0 top-1/2 h-5 w-[3px] -translate-y-1/2 rounded-full bg-xtrack-orange"
          />
        ) : null}
        <Icon
          aria-hidden="true"
          className={cn(
            "size-[1.1rem] shrink-0",
            active && "text-xtrack-orange",
          )}
        />
        {collapsed ? (
          <span className="sr-only">{item.label}</span>
        ) : (
          <>
            <span className="flex-1 font-medium">{item.label}</span>
            {active ? (
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-xtrack-orange"
              />
            ) : null}
          </>
        )}
      </Link>
    </li>
  );
}

interface SidebarNavProps {
  collapsed?: boolean;
  onNavigate?: () => void;
  onToggleCollapse?: () => void;
}

export function SidebarNav({
  collapsed = false,
  onNavigate,
  onToggleCollapse,
}: SidebarNavProps) {
  const pathname = usePathname();
  const user = useWorkspaceUser();

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div
        className={cn(
          "mb-5 flex items-center",
          collapsed ? "flex-col gap-3" : "justify-between gap-2",
        )}
      >
        {collapsed ? (
          <Link
            href="/overview"
            onClick={onNavigate}
            aria-label="XTrack overview"
            title="XTrack overview"
            className="inline-flex size-10 items-center justify-center rounded-2xl border border-line bg-white/[0.05] font-display text-lg font-bold leading-none tracking-[-0.05em]"
          >
            <span aria-hidden="true" className="text-xtrack-orange">
              X
            </span>
            <span aria-hidden="true" className="text-ink">
              T
            </span>
          </Link>
        ) : (
          <XTrackLogo href="/overview" size="md" className="px-1.5" />
        )}

        {onToggleCollapse ? (
          <IconButton
            label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            icon={collapsed ? <PanelLeftOpen /> : <PanelLeftClose />}
            variant="ghost"
            size="sm"
            onClick={onToggleCollapse}
            aria-expanded={!collapsed}
            className="text-ink-muted"
          />
        ) : null}
      </div>

      <nav
        aria-label="Workspace sections"
        className="xt-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden pr-0.5"
      >
        {collapsed ? null : (
          <p className="xt-meta mb-2.5 px-3.5 text-ink-subtle">Workspace</p>
        )}
        <ul className="space-y-1">
          {appNavigation.map((item) => (
            <NavRow
              key={item.href}
              item={item}
              active={isActivePath(pathname, item.href)}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </ul>
      </nav>

      {collapsed ? (
        <div className="mt-4 flex flex-col items-center gap-2 border-t border-line pt-4">
          <Link
            href="/settings"
            onClick={onNavigate}
            title={`${user.fullName} · Signed in`}
            aria-label={`${user.fullName}. Open Settings`}
            className="inline-flex size-10 items-center justify-center rounded-full border border-xtrack-orange/50 bg-gradient-to-br from-xtrack-primary/70 to-xtrack-deep-teal text-xs font-bold text-white"
          >
            {user.initials}
          </Link>
          <form action={signOutAction}>
            <button
              type="submit"
              title="Sign out"
              aria-label="Sign out"
              className="inline-flex size-8 items-center justify-center rounded-full text-ink-subtle transition-colors hover:bg-white/[0.08] hover:text-ink"
            >
              <LogOut aria-hidden="true" className="size-4" />
            </button>
          </form>
        </div>
      ) : (
        <div className="mt-4 rounded-2xl border border-line bg-xtrack-deep-teal/25 p-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full border border-xtrack-orange/50 bg-gradient-to-br from-xtrack-primary/70 to-xtrack-deep-teal text-xs font-bold text-white">
              {user.initials}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">
                {user.fullName}
              </p>
              <p className="truncate text-xs text-ink-subtle">
                {user.email}
              </p>
            </div>
            <form action={signOutAction}>
              <button
                type="submit"
                title="Sign out"
                aria-label="Sign out"
                className="inline-flex size-8 shrink-0 items-center justify-center rounded-full text-ink-subtle transition-colors hover:bg-white/[0.08] hover:text-ink"
              >
                <LogOut aria-hidden="true" className="size-4" />
              </button>
            </form>
          </div>
          <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-line bg-white/[0.04] px-2 py-1 text-[0.66rem] font-semibold uppercase tracking-[0.12em] text-ink-subtle">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-xtrack-primary"
            />
            Verified session
          </p>
        </div>
      )}
    </div>
  );
}
