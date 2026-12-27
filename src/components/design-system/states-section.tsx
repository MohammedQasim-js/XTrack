import { FileText, RefreshCw } from "lucide-react";

import { SecondaryButton } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { ErrorState } from "@/components/ui/error-state";
import { LoadingState } from "@/components/ui/loading-state";

import { ShowcaseSection } from "./showcase-section";

export function StatesSection() {
  return (
    <ShowcaseSection
      id="states"
      eyebrow="Feedback"
      title="Empty, loading, and error states"
      description="Each state explains what is happening and what the user can do next. None of them pretend that data exists."
    >
      <div className="grid gap-5 lg:grid-cols-2">
        <EmptyState
          icon={FileText}
          title="No documents yet"
          description="Upload your first receipt or renewal notice to start the vault. Confirmed facts will appear here with their sources."
          action={
            <SecondaryButton href="/design-system#brand">
              View the brand tokens
            </SecondaryButton>
          }
          className="h-full"
        />

        <LoadingState
          variant="skeleton"
          label="Loading your documents"
          description="Reading the vault and checking recent activity."
          rows={4}
          className="h-full"
        />

        <ErrorState
          title="We could not load this view"
          description="Check your connection and try again. No data was changed."
          action={
            <SecondaryButton
              href="/design-system#states"
              icon={<RefreshCw />}
            >
              Back to this section
            </SecondaryButton>
          }
          className="h-full"
        />

        <LoadingState
          variant="spinner"
          label="Checking the warranty period"
          description="Matching the item and confirmed dates."
          className="h-full"
        />
      </div>
    </ShowcaseSection>
  );
}
