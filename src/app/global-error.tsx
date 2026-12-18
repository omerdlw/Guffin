"use client";

import { type JSX, useEffect } from "react";
import { captureException } from "@sentry/nextjs";
import { Button } from "@/design/primitives/button";
import "./globals.css";

interface GlobalErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function GlobalError({
  error,
  reset,
}: GlobalErrorProps): JSX.Element {
  useEffect(() => {
    captureException(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="bg-surface text-content antialiased">
        <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6">
          <p className="text-content-secondary">Something went wrong.</p>
          <Button intent="primary" onClick={reset}>
            Try again
          </Button>
        </main>
      </body>
    </html>
  );
}
