import { getAllMediaWithState } from "@/lib/db";
import { Tv, Sparkles, LibraryBig } from "lucide-react";
import { SeriesCard } from "./components/series-card";

export const revalidate = 0;

export default async function TrackedSeriesPage() {
  const allMedia = await getAllMediaWithState();

  const seriesList = allMedia.filter((m) => m.media_type === "tv");

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border/40">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl">Tracked Series</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Manage your active TV show schedule and episode progress
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-xl bg-card border border-border/60 shadow-sm self-start md:self-auto">
          <LibraryBig className="w-4 h-4 text-primary" />
          <span>{seriesList.length} Active Series</span>
        </div>
      </div>

      {seriesList.length === 0 ? (
        <div className="p-12 text-center bg-card/40 border border-border/40 rounded-3xl space-y-3">
          <Tv className="w-12 h-12 text-muted-foreground/40 mx-auto" />
          <h3 className="font-heading font-bold text-lg">No Tracked Series Yet</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            Use the search bar at the top to search and track your favorite TV shows!
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
          {seriesList.map((series) => (
            <SeriesCard key={series.id} series={series} />
          ))}
        </div>
      )}
    </div>
  );
}
