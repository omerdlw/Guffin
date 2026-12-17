"use client";

import type { JSX } from "react";
import { RouteError } from "@/app/_route/boundary";

export default function CompanyError(props: {
  error: Error & { digest?: string };
  reset: () => void;
}): JSX.Element {
  return (
    <RouteError
      {...props}
      message="We couldn’t load this company right now. Please try again in a moment"
      title="Company unavailable"
    />
  );
}
