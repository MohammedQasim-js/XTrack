import type { Metadata } from "next";

import { BrandSection } from "@/components/design-system/brand-section";
import { ControlsSection } from "@/components/design-system/controls-section";
import { StatesSection } from "@/components/design-system/states-section";
import { SurfacesSection } from "@/components/design-system/surfaces-section";
import { PageContainer } from "@/components/ui/page-container";
import { SectionHeading } from "@/components/ui/section-heading";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata: Metadata = {
  title: "Design system",
};

export default function DesignSystemPage() {
  return (
    <PageContainer size="wide" className="py-8 sm:py-10 lg:py-12">
      <SectionHeading
        as="h1"
        eyebrow="Design system"
        title="One palette. One glass language. Every state."
        description="The shared visual language for every XTrack screen: tokens, glass surfaces, accessible controls, motion, and feedback states."
        actions={
          <StatusBadge tone="info" dot>
            Living reference
          </StatusBadge>
        }
      />

      <div className="mt-10 space-y-10 sm:mt-12 sm:space-y-14">
        <BrandSection />
        <SurfacesSection />
        <ControlsSection />
        <StatesSection />
      </div>
    </PageContainer>
  );
}
