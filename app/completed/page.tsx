import { getAllMediaWithState } from "@/lib/db";
import { CategoryView } from "@/app/components/ui/category-view";

export const revalidate = 0;

export default async function CompletedPage() {
  const allMedia = await getAllMediaWithState();

  const completedItems = allMedia.filter((m) => {
    if (m.media_type === "movie") {
      return Boolean(m.watch_state?.is_movie_watched);
    } else {
      return Boolean(
        m.total_episodes_count &&
          m.watched_episodes_count &&
          m.total_episodes_count > 0 &&
          m.watched_episodes_count === m.total_episodes_count
      );
    }
  });

  return (
    <CategoryView
      title="Up to Date / Completed"
      description="All finished movies and fully watched TV series in your personal collection"
      accent="emerald"
      countLabel="Titles Finished"
      searchPlaceholder="Search your completed titles…"
      totalCount={completedItems.length}
      sections={[{ key: "all", items: completedItems }]}
      showTypeFilter
      emptyIcon="check"
      emptyTitle="No Completed Items Found"
      emptyMessage="Mark movies as watched or finish all show episodes to see them in your completed library!"
    />
  );
}
