import Link from "next/link";

import { PageContainer } from "@/components/ui/page-container";
import { XTrackLogo } from "@/components/ui/xtrack-logo";
import { marketingNavigation } from "@/config/navigation";

const productLinks = [
  { label: "Open XTrack", href: "/overview" },
  { label: "Sign in", href: "/login" },
  { label: "Design system", href: "/design-system" },
] as const;

const legalLinks = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
] as const;

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: readonly { label: string; href: string }[];
}) {
  return (
    <nav aria-label={`Footer: ${title}`}>
      <p className="xt-meta text-ink-subtle">{title}</p>
      <ul className="mt-4 space-y-2.5">
        {links.map((item) => (
          <li key={item.href}>
            <Link
              href={item.href}
              className="xt-body-sm font-medium text-ink-muted transition-colors hover:text-ink"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function SiteFooter() {
  return (
    <footer className="relative mt-8 border-t border-line/70">
      <PageContainer size="wide" className="py-12 sm:py-14">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.65fr)_minmax(0,0.65fr)_minmax(0,0.65fr)] lg:gap-10">
          <div className="max-w-sm sm:col-span-2 lg:col-span-1">
            <XTrackLogo href="/" size="md" />
            <p className="xt-body-sm mt-4 text-ink-muted">
              XTrack brings receipts, warranty cards, renewal notices, and the
              deadlines that follow into one intelligent ownership vault.
              Evidence behind every fact. You approve every step.
            </p>
            <p className="xt-caption mt-4 text-ink-subtle">
              Tracking what matters. Guiding what&apos;s next.
            </p>
          </div>

          <FooterColumn title="Explore" links={marketingNavigation} />
          <FooterColumn title="Product" links={productLinks} />
          <FooterColumn title="Legal" links={legalLinks} />
        </div>

        <div className="mt-10 flex flex-col gap-3 border-t border-line/70 pt-6 text-ink-subtle sm:flex-row sm:items-center sm:justify-between">
          <p className="xt-caption">© 2026 XTrack. All rights reserved.</p>
          <p className="xt-caption max-w-md sm:text-right">
            Preview build: accounts, uploads, and document intake are not
            connected yet.
          </p>
        </div>
      </PageContainer>
    </footer>
  );
}
