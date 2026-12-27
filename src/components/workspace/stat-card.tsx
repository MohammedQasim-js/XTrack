import type { LucideIcon } from "lucide-react";
import Link from "next/link";

import { GlassCard } from "@/components/ui/glass-card";
import { cn } from "@/lib/utils";

interface StatCardProps {
  label: string;
  value: string;
  hint: string;
  icon: LucideIcon;
  href?: string;
  className?: string;
}

/** Summary tile for the Overview dashboard. Links open the related page. */
export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  href,
  className,
}: StatCardProps) {
  const card = (
    <GlassCard
      variant="interactive"
      padding="sm"
      className={cn("flex h-full flex-col gap-3", className)}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="xt-caption font-medium text-ink-muted">{label}</span>
        <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-xl border border-line bg-xtrack-primary/20 text-xtrack-orange">
          <Icon aria-hidden="true" className="size-4" />
        </span>
      </div>
      <p className="xt-tabular font-display text-3xl font-bold leading-none tracking-[-0.03em] text-ink">
        {value}
      </p>
      <p className="xt-caption text-ink-subtle">{hint}</p>
    </GlassCard>
  );

  if (!href) return card;

  return (
    <Link href={href} className="block h-full rounded-[1.5rem]">
      {card}
    </Link>
  );
}
