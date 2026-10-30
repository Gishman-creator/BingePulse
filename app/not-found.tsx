"use client";

import { ArrowLeft } from "lucide-react";
import { ErrorState } from "@/app/components/ui/error-state";

export default function NotFound() {
  return (
    <ErrorState
      code="404"
      title="Page Not Found"
      description="The page or title you're looking for doesn't exist or has been moved. Let's get you back on track."
      primary={{
        label: "Go Back",
        loadingLabel: "Going back...",
        icon: <ArrowLeft className="w-4 h-4" />,
        onClick: () => {
          if (window.history.length > 1) {
            window.history.back();
            setTimeout(() => window.location.reload(), 100);
          } else {
            window.location.assign("/");
          }
        },
      }}
    />
  );
}
