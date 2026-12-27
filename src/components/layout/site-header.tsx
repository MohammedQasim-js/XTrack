"use client";

import { ArrowRight, Menu, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import {
  IconButton,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/button";
import { GlassNavbar } from "@/components/ui/glass-navbar";
import { XTrackLogo } from "@/components/ui/xtrack-logo";
import { marketingNavigation } from "@/config/navigation";

export function SiteHeader() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) {
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 px-4 pt-4 sm:px-6 lg:px-8">
      <GlassNavbar className="mx-auto flex max-w-7xl items-center justify-between gap-3 rounded-full px-4 py-2.5 sm:px-5">
        <XTrackLogo href="/" size="sm" />

        <div className="hidden items-center gap-1 lg:flex">
          {marketingNavigation.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className="xt-body-sm rounded-full px-4 py-2 font-medium text-ink-muted transition-colors hover:bg-white/[0.06] hover:text-ink"
            >
              {item.label}
            </Link>
          ))}
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <SecondaryButton href="/login" size="sm">
            Sign in
          </SecondaryButton>
          <PrimaryButton
            href="/overview"
            size="sm"
            icon={<ArrowRight />}
            iconPosition="right"
          >
            Open XTrack
          </PrimaryButton>
        </div>

        <IconButton
          className="lg:hidden"
          label={open ? "Close navigation menu" : "Open navigation menu"}
          icon={open ? <X /> : <Menu />}
          variant="ghost"
          size="sm"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls="marketing-mobile-menu"
        />
      </GlassNavbar>

      {open ? (
        <div
          id="marketing-mobile-menu"
          className="xt-glass mx-auto mt-2 max-w-7xl rounded-3xl p-4 lg:hidden"
        >
          <nav aria-label="Mobile marketing navigation" className="flex flex-col gap-1">
            {marketingNavigation.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className="xt-body-sm rounded-2xl px-4 py-3 font-medium text-ink-muted transition-colors hover:bg-white/[0.06] hover:text-ink"
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <div className="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
            <SecondaryButton
              href="/login"
              onClick={() => setOpen(false)}
              fullWidth
            >
              Sign in
            </SecondaryButton>
            <PrimaryButton
              href="/overview"
              onClick={() => setOpen(false)}
              fullWidth
              icon={<ArrowRight />}
              iconPosition="right"
            >
              Open XTrack
            </PrimaryButton>
          </div>
        </div>
      ) : null}
    </header>
  );
}
