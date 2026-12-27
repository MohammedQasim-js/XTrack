import type { LucideIcon } from "lucide-react";

export type NavItemStatus = "available" | "soon";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description?: string;
  status: NavItemStatus;
}
