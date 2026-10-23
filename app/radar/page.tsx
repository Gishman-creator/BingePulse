import { getAllMediaWithState } from "@/lib/db";
import { CategoryView } from "@/app/components/ui/category-view";

export const revalidate = 0;

export default async function RadarPage() {
  const allMedia = await getAllMediaWithState();
  const today = new Date().toISOString().split("T")[0];

  const radarItems = allMedia.filter((m) => {
    // Movies that are unreleased or have future release date
    if (m.media_type === "movie") {
      if (m.status !== "Released") return true;
      if (m.next_release_date && m.next_release_date > today) return true;
      return false;
    }
    // TV shows in production, planned, or with future release date
    if (m.next_release_date && m.next_release_date > today) return true;
    if (m.status === "In Production" || m.status === "Planned") return true;
    return false;
  });

  return (
    <CategoryView
      title="Unreleased & Radar"
      description="Track upcoming movies and show releases"
      accent="purple"
      countLabel="Upcoming Releases"
      searchPlaceholder="Search your radar…"
      totalCount={radarItems.length}
      sections={[{ key: "all", items: radarItems }]}
      emptyIcon="radar"
      emptyTitle="Radar Queue Empty"
      emptyMessage="Search for upcoming movies or TV series in production and add them to your radar tracking list!"
    />
  );
}
