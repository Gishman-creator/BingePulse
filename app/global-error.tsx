"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { ErrorState } from "@/app/components/ui/error-state";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global application exception caught:", error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="bg-background text-foreground font-sans antialiased min-h-screen">
        <ErrorState
          code="500"
          title="Application Error"
          description="A server-side exception occurred while loading BingePulse. Refresh to get back on track."
          reference={error?.digest}
          primary={{
            label: "Refresh Page",
            loadingLabel: "Refreshing...",
            icon: <RefreshCw className="w-4 h-4" />,
            onClick: () => window.location.reload(),
          }}
        />
      </body>
    </html>
  );
}
