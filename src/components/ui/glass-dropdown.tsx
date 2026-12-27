"use client";

import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

export interface GlassDropdownItem {
  label: string;
  description?: string;
  icon?: LucideIcon;
  onSelect?: () => void;
  disabled?: boolean;
  tone?: "default" | "danger";
}

interface GlassDropdownProps {
  triggerLabel: string;
  items: GlassDropdownItem[];
  triggerIcon?: ReactNode;
  triggerClassName?: string;
  contentClassName?: string;
  label?: string;
  align?: "start" | "center" | "end";
  sideOffset?: number;
}

/**
 * Glass action menu with keyboard support from Radix. The trigger is a native
 * button, so focus and ref handling stay inside this component.
 */
export function GlassDropdown({
  triggerLabel,
  items,
  triggerIcon,
  triggerClassName,
  contentClassName,
  label,
  align = "end",
  sideOffset = 8,
}: GlassDropdownProps) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          className={cn(
            "xt-button xt-button-secondary min-h-11 gap-2 px-5 text-sm",
            triggerClassName,
          )}
        >
          {triggerIcon ? (
            <span
              aria-hidden="true"
              className="shrink-0 [&>svg]:size-[1.1em]"
            >
              {triggerIcon}
            </span>
          ) : null}
          <span>{triggerLabel}</span>
          <ChevronDown
            aria-hidden="true"
            className="size-4 opacity-70"
          />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align={align}
          sideOffset={sideOffset}
          className={cn("xt-dropdown-content", contentClassName)}
        >
          {label ? (
            <DropdownMenu.Label className="xt-dropdown-label">
              {label}
            </DropdownMenu.Label>
          ) : null}
          {items.map((item, index) => {
            const Icon = item.icon;
            return (
              <DropdownMenu.Item
                key={`${item.label}-${index}`}
                disabled={item.disabled}
                onSelect={item.onSelect}
                className={cn(
                  "xt-dropdown-item",
                  item.tone === "danger" && "xt-dropdown-item-danger",
                )}
              >
                {Icon ? (
                  <Icon aria-hidden="true" className="size-4 shrink-0" />
                ) : null}
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span>{item.label}</span>
                  {item.description ? (
                    <span className="text-xs leading-snug text-ink-subtle">
                      {item.description}
                    </span>
                  ) : null}
                </span>
              </DropdownMenu.Item>
            );
          })}
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
