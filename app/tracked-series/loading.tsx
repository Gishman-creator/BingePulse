import { MediaGridSkeleton } from "@/app/components/ui/media-card-skeleton";
import { CachedCategoryLoading } from "@/app/components/ui/cached-category-loading";

export default function TrackedSeriesLoading() {
  return (
    <CachedCategoryLoading
      title="Tracked Series"
      fallback={
    <MediaGridSkeleton
      info={{
        title: "Tracked Series",
        description: "Manage your active TV show schedule and episode progress",
        countLabel: "Active Series",
        countClass: "text-indigo-400",
        searchPlaceholder: "Search your tracked series…",
      }}
    />
      }
    />
  );
}
