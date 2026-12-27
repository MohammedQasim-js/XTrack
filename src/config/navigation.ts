import {
  Archive,
  CalendarClock,
  FilePenLine,
  FileText,
  LayoutDashboard,
  Palette,
  Settings,
  Sparkles,
} from "lucide-react";

import type { NavItem } from "@/types";

export const marketingNavigation = [
  { label: "Problem", href: "/#problem" },
  { label: "Solution", href: "/#solution" },
  { label: "Timeline", href: "/#timeline" },
  { label: "Agent", href: "/#agent" },
  { label: "Control", href: "/#control" },
] as const;

export const appNavigation: NavItem[] = [
  {
    label: "Overview",
    href: "/overview",
    icon: LayoutDashboard,
    description: "Your vault at a glance",
    status: "available",
  },
  {
    label: "My Vault",
    href: "/vault",
    icon: Archive,
    description: "Products and subscriptions",
    status: "available",
  },
  {
    label: "Documents",
    href: "/documents",
    icon: FileText,
    description: "Receipts and renewal notices",
    status: "available",
  },
  {
    label: "Timeline",
    href: "/timeline",
    icon: CalendarClock,
    description: "Deadlines and renewals",
    status: "available",
  },
  {
    label: "AI Agent",
    href: "/agent",
    icon: Sparkles,
    description: "Checks, evidence, and drafts",
    status: "available",
  },
  {
    label: "Draft Center",
    href: "/drafts",
    icon: FilePenLine,
    description: "Claims and cancellations",
    status: "available",
  },
  {
    label: "Settings",
    href: "/settings",
    icon: Settings,
    description: "Profile and preferences",
    status: "available",
  },
];

export const utilityNavigation: NavItem[] = [
  {
    label: "Design system",
    href: "/design-system",
    icon: Palette,
    description: "Tokens and components",
    status: "available",
  },
];
