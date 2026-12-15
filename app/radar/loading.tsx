import { MediaGridSkeleton } from "@/app/components/ui/media-card-skeleton";
import { CachedCategoryLoading } from "@/app/components/ui/cached-category-loading";

export default function RadarLoading() {
  return (
    <CachedCategoryLoading
      title="Unreleased & Radar"
      fallback={
    <MediaGridSkeleton
      info={{
        title: "Unreleased & Radar",
        description: "Track upcoming movies and show releases",
        countLabel: "Upcoming Releases",
        countClass: "text-purple-400",
        searchPlaceholder: "Search your radar…",
      }}
    />
      }
    />
  );
}
