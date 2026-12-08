import type { JSX } from "react";
import type { Metadata } from "next";
import { LegalPage } from "@/app/(legal)/_content/view";
import { TERMS } from "@/app/(legal)/_content/documents";

export const metadata: Metadata = {
  alternates: { canonical: TERMS.path },
  description: TERMS.description,
  title: TERMS.title,
};

export default function TermsPage(): JSX.Element {
  return <LegalPage document={TERMS} />;
}
