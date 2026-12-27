import type { Metadata } from "next";

import {
  LegalPage,
  type LegalPageSection,
} from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Terms",
  description:
    "The terms that cover use of the XTrack website and workspace preview.",
};

const sections: readonly LegalPageSection[] = [
  {
    heading: "Overview",
    paragraphs: [
      "These terms cover your use of the XTrack website and workspace preview. By browsing the site, you accept these terms.",
    ],
  },
  {
    heading: "Preview status",
    paragraphs: [
      "XTrack is in a preview build. Sign-in, document upload, extraction, and agent tools are not connected yet. Features, screens, and content may change or be removed without notice.",
    ],
  },
  {
    heading: "Examples on this site",
    paragraphs: [
      "Receipts, warranties, subscriptions, timelines, and drafts shown on the landing page and inside the workspace are illustrative. They describe how the product is designed to work. They are not a real purchase, policy, or claim.",
    ],
  },
  {
    heading: "What XTrack does and does not do",
    paragraphs: [
      "XTrack is designed to help you organise ownership records, find evidence, check dates, and prepare drafts.",
      "XTrack does not submit a warranty claim, send a message to a merchant or provider, or cancel a subscription for you. Every export needs your approval, and every claim outcome is decided by the provider.",
    ],
  },
  {
    heading: "Acceptable use",
    paragraphs: [
      "Do not misuse the site, attempt to disrupt it, scrape it at scale, or upload content you do not have the right to share once uploads are enabled.",
    ],
  },
  {
    heading: "Intellectual property",
    paragraphs: [
      "The XTrack name, interface, copy, and design belong to XTrack. You may not copy or redistribute them without permission.",
    ],
  },
  {
    heading: "No warranty",
    paragraphs: [
      "The preview is provided as is, without warranties of any kind. Date calculations and document extraction are aids, not legal or financial advice. Check the original documents before you rely on a date or a claim.",
    ],
  },
  {
    heading: "Changes to these terms",
    paragraphs: [
      "These terms may be updated as the product changes. The updated date at the top of this page shows the latest revision.",
    ],
  },
];

export default function TermsPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Terms"
      updated="26 December 2026"
      intro="Plain terms for using the XTrack preview: what the site shows, what it does not do yet, and where responsibility stays with you."
      sections={sections}
    />
  );
}
