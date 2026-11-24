import { loadMediaDetail } from "@/app/media/[id]/load-media-detail";
import { MediaDetailView } from "@/app/media/[id]/components/media-detail-view";
import { TitlePanelMarker } from "@/app/components/title-panel/title-panel-context";
import { TitleNotFound } from "@/app/components/title-panel/title-not-found";

export const revalidate = 0;

interface PageProps {
  params: Promise<{ id: string }>;
}

// Soft navigations to /media/<slug> land here, so the title opens beside / over the current page
export default async function InterceptedMediaDetailPage({ params }: PageProps) {
  const { id: slug } = await params;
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
