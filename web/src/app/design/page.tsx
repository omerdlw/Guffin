import type { JSX } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Specimen } from "@/design/specimen";

export const metadata: Metadata = {
  robots: { index: false },
  title: "Design specimen",
};

export default function DesignPage(): JSX.Element {
  if (process.env.NODE_ENV === "production") notFound();
  return <Specimen />;
}
