import { getAllMediaWithState } from "@/lib/db";
import { CategoryView } from "@/app/components/ui/category-view";

export const revalidate = 0;

export default async function TrackedSeriesPage() {
  const allMedia = await getAllMediaWithState();

  const seriesList = allMedia.filter((m) => m.media_type === "tv");

  return (
    <CategoryView
      title="Tracked Series"
      description="Manage your active TV show schedule and episode progress"
      accent="indigo"
      countLabel="Active Series"
      searchPlaceholder="Search your tracked series…"
      totalCount={seriesList.length}
      sections={[{ key: "all", items: seriesList }]}
      emptyIcon="tv"
      emptyTitle="No Tracked Series Yet"
      emptyMessage="Use the search bar at the top to search and track your favorite TV shows!"
    />
  );
}
