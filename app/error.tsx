"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { ErrorState } from "@/app/components/ui/error-state";

export default function ErrorPage({
  error,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application runtime error caught by boundary:", error);
  }, [error]);

  const message = error?.message?.toLowerCase() || "";
  const isNetworkError = message.includes("fetch") || message.includes("network");

  return (
    <ErrorState
      code={isNetworkError ? "Offline" : "Oops"}
      title={isNetworkError ? "Connection Error" : "Something Went Wrong"}
      description={
        isNetworkError
          ? "We couldn't connect to the server. Check your network connection and try again."
          : "An unexpected error occurred while loading this page. Refresh to get back on track."
      }
      reference={error?.digest}
      primary={{
        label: "Refresh Page",
        loadingLabel: "Refreshing...",
        icon: <RefreshCw className="w-4 h-4" />,
        onClick: () => window.location.reload(),
      }}
    />
  );
}
