import type { Metadata } from "next";

import {
  LegalPage,
  type LegalPageSection,
} from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "How the XTrack preview handles information, and how account data will be treated when sign-in opens.",
};

const sections: readonly LegalPageSection[] = [
  {
    heading: "Overview",
    paragraphs: [
      "XTrack is a personal ownership vault for receipts, warranty cards, renewal notices, and the deadlines that follow. This page explains what the current preview does with information, and how XTrack intends to handle account data when sign-in opens.",
      "XTrack is in a preview build. The landing page, workspace preview, and legal pages are public. No account data is stored yet.",
    ],
  },
  {
    heading: "What this preview stores",
    paragraphs: [
      "Nothing about you. The preview has no sign-in, no database connection, and no document upload. Records, dates, and drafts shown on the landing page and in the workspace are illustrative examples built into the interface.",
      "No cookies are required to view the landing page. Browser preferences such as reduced motion are read locally by your browser and are not sent to XTrack.",
    ],
  },
  {
    heading: "Server logs",
    paragraphs: [
      "Like most websites, the hosting provider may record standard request details such as IP address, browser type, requested page, and time of request. These logs are used only to operate the site, diagnose errors, and prevent abuse.",
    ],
  },
  {
    heading: "When accounts open",
    paragraphs: [
      "Before sign-in and document intake are enabled, this policy will be updated with the specific storage, retention, and deletion terms that apply.",
      "The intended model is simple: your documents belong to you. Extracted facts keep a link to their source. XTrack does not sell personal information. Nothing is submitted to a merchant, warranty provider, or subscription service without your approval.",
    ],
  },
  {
    heading: "Your choices",
    paragraphs: [
      "Because this preview stores no account data, there is nothing to export or delete. When accounts open, you will be able to access, export, and delete your records from the workspace.",
    ],
  },
  {
    heading: "Changes to this policy",
    paragraphs: [
      "This policy will change as the product grows. The updated date at the top of this page always shows the latest revision.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <LegalPage
      eyebrow="Legal"
      title="Privacy"
      updated="26 December 2026"
      intro="XTrack is built around evidence you can check and actions you approve. This preview keeps things simple: it does not collect account data, and it does not upload your documents."
      sections={sections}
    />
  );
}
