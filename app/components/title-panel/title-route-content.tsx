import { loadMediaDetail } from "@/app/media/[id]/load-media-detail";
import { MediaDetailView } from "@/app/media/[id]/components/media-detail-view";
import { TitlePanelMarker } from "./title-panel-context";
import { TitleNotFound } from "./title-not-found";

/** Loads a title and renders it for the panel / sheet. Used when a /media/... URL is opened directly. */
export async function TitleRouteContent({ slug }: { slug: string }) {
  const data = await loadMediaDetail(slug);
  return (
    <>
      <TitlePanelMarker />
      {data ? (
        <MediaDetailView
          key={`${data.item.media_type}-${data.item.id}`}
          item={data.item}
          isTracked={data.isTracked}
        />
      ) : (
        <TitleNotFound />
      )}
    </>
  );
}
