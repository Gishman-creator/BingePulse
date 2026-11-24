import { Suspense } from "react";
import { TitleRouteContent } from "@/app/components/title-panel/title-route-content";
import { TitlePanelMarker } from "@/app/components/title-panel/title-panel-context";
import { TitleSkeleton } from "@/app/components/title-panel/title-skeleton";

export const revalidate = 0;

interface PageProps {
  params: Promise<{ catchAll: string[] }>;
}

// Navigating anywhere that is not a title clears the title panel. A /media/<slug> URL opened directly
// (reload, shared link) is not intercepted, so it lands here and is shown in the panel / sheet over the hub.
export default async function CatchAll({ params }: PageProps) {
  const { catchAll } = await params;
  if (catchAll[0] !== "media" || catchAll.length !== 2) return null;
  const slug = decodeURIComponent(catchAll[1]);
  return (
    <Suspense
      fallback={
        <>
          <TitlePanelMarker />
          <TitleSkeleton />
        </>
      }
    >
      <TitleRouteContent slug={slug} />
    </Suspense>
  );
}
