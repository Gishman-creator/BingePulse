"use client";

import { useEffect } from "react";
import { RefreshCw } from "lucide-react";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Application runtime error caught by boundary:", error);
  }, [error]);

  const handleRefresh = () => {
    if (typeof window !== "undefined") {
      window.location.reload();
    } else {
      reset();
    }
  };

  const isNetworkError =
    error?.message?.toLowerCase().includes("fetch") ||
    error?.message?.toLowerCase().includes("network") ||
    error?.message?.toLowerCase().includes("failed to fetch");

  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center text-center px-4 animate-in fade-in zoom-in-95 duration-300">
      {/* Plain Logo without effects */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.svg"
        alt="BingePulse Logo"
        className="dark:hidden w-20 h-20 sm:w-24 sm:h-24 object-contain mx-auto"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo_white.svg"
        alt="BingePulse Logo"
        className="hidden dark:block w-20 h-20 sm:w-24 sm:h-24 object-contain mx-auto"
      />

      {/* Heading matching 404 style */}
      <h1 className="font-heading font-black text-2xl sm:text-3xl text-foreground mb-1.5 mt-0">
        {isNetworkError ? "Connection Error" : "Something Went Wrong"}
      </h1>

      {/* Description Text directly near the logo/heading */}
      <p className="text-xs sm:text-sm text-muted-foreground max-w-md mx-auto leading-relaxed font-medium mb-8">
        {isNetworkError
          ? "We couldn't connect to the server. Please check your network connection and try again."
          : "An unexpected error occurred while loading this page. Let’s refresh to get you back on track!"}
      </p>

      {/* Refresh Button matching 404 button style */}
      <button
        onClick={handleRefresh}
        className="inline-flex items-center gap-2 px-6 py-3 mt-4 rounded-2xl text-xs sm:text-sm font-semibold bg-primary hover:bg-primary/90 text-primary-foreground transition-all shadow-lg hover:shadow-glow hover:-translate-y-0.5 cursor-pointer"
      >
        <RefreshCw className="w-4 h-4" /> Refresh Page
      </button>
    </div>
  );
}
