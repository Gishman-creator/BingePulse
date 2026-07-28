import { getAllMediaWithState } from "@/lib/db";
import { LibraryBig, Radar, Sparkles } from "lucide-react";
import { UpcomingReleaseCard } from "./components/upcoming-release-card";

export const revalidate = 0;

export default async function RadarPage() {
  const allMedia = await getAllMediaWithState();
  const today = new Date().toISOString().split("T")[0];

  const radarItems = allMedia.filter((m) => {
    if (m.next_release_date && m.next_release_date > today) return true;
    if (m.status === "In Production" || m.status === "Planned") return true;
    return false;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border/40">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl">Unreleased & Radar</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Track upcoming movies and show releases
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-xl bg-card border border-border/60 shadow-sm self-start md:self-auto">
          <LibraryBig className="w-4 h-4 text-purple-400" />
          <span>{radarItems.length} Upcoming Radar Releases</span>
        </div>
      </div>

      {radarItems.length === 0 ? (
        <div className="p-12 text-center bg-card/40 border border-border/40 rounded-3xl space-y-3">
          <Radar className="w-12 h-12 text-muted-foreground/40 mx-auto" />
          <h3 className="font-heading font-bold text-lg">Radar Queue Empty</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Search for upcoming movies or TV series in production and add them to your radar tracking list!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
          {radarItems.map((media) => (
            <UpcomingReleaseCard key={media.id} media={media} />
          ))}
        </div>
      )}
    </div>
  );
}
