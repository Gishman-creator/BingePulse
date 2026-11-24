import { TitlePanelMarker } from "@/app/components/title-panel/title-panel-context";
import { TitleSkeleton } from "@/app/components/title-panel/title-skeleton";

export default function InterceptedMediaLoading() {
  return (
    <>
      <TitlePanelMarker />
      <TitleSkeleton />
    </>
  );
}
