import { UpNextSkeleton } from "@/app/components/ui/media-card-skeleton";
import { CachedCategoryLoading } from "@/app/components/ui/cached-category-loading";

export default function UpNextLoading() {
  return <CachedCategoryLoading title="Up Next Queue" fallback={<UpNextSkeleton />} />;
}
