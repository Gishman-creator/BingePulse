import { getAllMediaWithState } from "@/lib/db";
import { CategoryView } from "@/app/components/ui/category-view";
import { getUpNextGroups } from "@/lib/up-next";

export const revalidate = 0;

export default async function UpNextPage() {
  const allMedia = await getAllMediaWithState();
  const today = new Date().toISOString().split("T")[0];

  const { watching, remaining } = getUpNextGroups(allMedia, today);
  const totalUpNext = watching.length + remaining.length;

  return (
    <CategoryView
      title="Up Next Queue"
      description="Released movies and freshly aired show episodes ready to watch"
      accent="amber"
      countLabel="Ready to Binge"
      searchPlaceholder="Search your Up Next queue…"
      totalCount={totalUpNext}
      sections={[
        {
          key: "watching",
          title: "Currently Watching",
          description: "Shows you've started, latest watched first",
          items: watching,
          previewRows: 1,
          stickyHeading: true,
          emptyMessage: "Mark an episode as watched and the show will appear here.",
        },
        {
          key: "remaining",
          title: "Up Next",
          description: "Everything else that's ready to watch",
          items: remaining,
          previewRows: 2,
          stickyHeading: true,
          emptyMessage: "Nothing else is waiting in your queue.",
        },
      ]}
      emptyIcon="flame"
      emptyTitle="Your Up Next Queue is Clear!"
      emptyMessage="You are completely caught up on all released movies and show episodes. Use the search bar above to track new titles!"
    />
  );
}
