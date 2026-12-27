import { GlassCard } from "@/components/ui/glass-card";
import { XTrackLogo } from "@/components/ui/xtrack-logo";

import {
  ShowcaseLabel,
  ShowcaseSection,
} from "./showcase-section";

const swatches = [
  {
    name: "Primary",
    token: "--xtrack-primary",
    hex: "#157A7A",
    use: "Actions, focus support, and calm highlights.",
  },
  {
    name: "Deep teal",
    token: "--xtrack-deep-teal",
    hex: "#0B4352",
    use: "Depth, sidebar gradients, and quiet panels.",
  },
  {
    name: "Midnight",
    token: "--xtrack-midnight",
    hex: "#0F1C38",
    use: "Page base, dark surfaces, and text on orange.",
  },
  {
    name: "Orange",
    token: "--xtrack-orange",
    hex: "#FA932C",
    use: "Primary action, attention, and small accents.",
  },
] as const;

export function BrandSection() {
  return (
    <ShowcaseSection
      id="brand"
      eyebrow="Foundations"
      title="Brand and typography"
      description="A text wordmark, one four-colour palette, and a type scale that stays readable on every glass surface."
    >
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.12fr)_minmax(0,0.88fr)]">
        <GlassCard variant="subtle" padding="lg">
          <ShowcaseLabel>Typography scale</ShowcaseLabel>

          <p className="xt-meta text-ink-subtle">Display · Manrope 700</p>
          <p className="xt-display mt-3">Own the evidence.</p>

          <div className="mt-7 space-y-5 border-t border-line pt-6">
            <div>
              <p className="xt-meta text-ink-subtle">
                Heading 2 · Manrope 650
              </p>
              <p className="xt-heading-2 mt-2">Guiding what&apos;s next.</p>
            </div>
            <div>
              <p className="xt-meta text-ink-subtle">
                Heading 3 · Manrope 600
              </p>
              <p className="xt-heading-3 mt-2">Warranty check</p>
            </div>
            <div>
              <p className="xt-meta text-ink-subtle">Body · Inter</p>
              <p className="xt-body mt-2 max-w-2xl text-ink-muted">
                XTrack keeps receipts, warranty terms, and renewal dates in one
                private vault. Every important fact keeps its source.
              </p>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-6">
              <p className="xt-caption text-ink-muted">
                Caption · Last reviewed 2 minutes ago
              </p>
              <p className="xt-meta text-xtrack-orange">
                Metadata · Evidence verified
              </p>
            </div>
          </div>
        </GlassCard>

        <div className="flex flex-col gap-5">
          <GlassCard
            variant="subtle"
            padding="lg"
            className="flex flex-col items-center text-center"
          >
            <ShowcaseLabel className="self-start">Wordmark</ShowcaseLabel>
            <div className="flex flex-1 items-center py-4">
              <XTrackLogo
                size="lg"
                showTagline
                className="items-center text-center"
              />
            </div>
            <p className="xt-caption max-w-xs text-ink-muted">
              The wordmark is its own component. Swap it later without changing
              any layout.
            </p>
          </GlassCard>

          <GlassCard variant="subtle" padding="md">
            <ShowcaseLabel>Palette</ShowcaseLabel>
            <div className="grid gap-3 sm:grid-cols-2">
              {swatches.map((swatch) => (
                <div
                  key={swatch.token}
                  className="rounded-2xl border border-line bg-xtrack-midnight/30 p-3"
                >
                  <div
                    className="h-16 rounded-xl border border-white/10"
                    style={{ backgroundColor: `var(${swatch.token})` }}
                  />
                  <div className="mt-3 flex items-start justify-between gap-2">
                    <p className="text-sm font-semibold text-ink">
                      {swatch.name}
                    </p>
                    <code className="font-mono text-[0.68rem] text-ink-muted">
                      {swatch.hex}
                    </code>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-ink-subtle">
                    {swatch.use}
                  </p>
                  <code className="mt-2 block text-[0.68rem] text-ink-subtle">
                    var({swatch.token})
                  </code>
                </div>
              ))}
            </div>
            <p className="xt-caption mt-4 text-ink-subtle">
              Only these four values are base colours. Light and shade appear
              only at low alpha for text, borders, and depth.
            </p>
          </GlassCard>
        </div>
      </div>
    </ShowcaseSection>
  );
}
