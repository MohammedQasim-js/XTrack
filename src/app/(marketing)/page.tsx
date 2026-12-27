import { AgentSection } from "@/components/marketing/agent-section";
import { ControlSection } from "@/components/marketing/control-section";
import { FinalCta } from "@/components/marketing/final-cta";
import { HeroSection } from "@/components/marketing/hero-section";
import { ProblemSection } from "@/components/marketing/problem-section";
import { SolutionSection } from "@/components/marketing/solution-section";
import { TimelineSection } from "@/components/marketing/timeline-section";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ProblemSection />
      <SolutionSection />
      <TimelineSection />
      <AgentSection />
      <ControlSection />
      <FinalCta />
    </>
  );
}
