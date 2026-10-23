"use client";

import { useRouter } from "next/navigation";
import { NotificationsPanel } from "@/app/components/notifications-panel";

// Direct-URL version of the notifications panel (the bell opens it as a modal instead)
export default function NotificationsPage() {
  const router = useRouter();

  return (
    <NotificationsPanel
      onClose={() => {
        if (typeof window !== "undefined" && window.history.length > 1) {
          router.back();
        } else {
          router.push("/");
        }
      }}
    />
  );
}
