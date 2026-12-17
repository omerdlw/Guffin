import type { JSX } from "react";
import { LegalPage } from "@/app/(legal)/_content/view";
import { PRIVACY } from "@/app/(legal)/_content/documents";

export default function Loading(): JSX.Element {
  return <LegalPage document={PRIVACY} />;
}
