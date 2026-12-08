import type { JSX } from "react";
import { Spinner } from "@/design";

export default function Loading(): JSX.Element {
  return <Spinner size={30} />;
}
