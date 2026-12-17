import type { JSX } from "react";
import type { Metadata } from "next";
import { LegalPage } from "@/app/(legal)/_content/view";
import { PRIVACY } from "@/app/(legal)/_content/documents";

export const metadata: Metadata = {
  alternates: { canonical: PRIVACY.path },
  description: PRIVACY.description,
  title: PRIVACY.title,
};

export default function PrivacyPage(): JSX.Element {
  return <LegalPage document={PRIVACY} />;
}
