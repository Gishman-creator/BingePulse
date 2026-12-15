import { MediaGridSkeleton } from "@/app/components/ui/media-card-skeleton";
import { CachedCategoryLoading } from "@/app/components/ui/cached-category-loading";

export default function CompletedLoading() {
  return (
    <CachedCategoryLoading
      title="Up to Date / Completed"
      fallback={
    <MediaGridSkeleton
      info={{
        title: "Up to Date / Completed",
        description: "All finished movies and fully watched TV series in your personal collection",
        countLabel: "Titles Finished",
        countClass: "text-emerald-400",
        searchPlaceholder: "Search your completed titles…",
      }}
    />
      }
    />
  );
}
