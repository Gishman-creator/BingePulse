import Link from "next/link";
import { getAllMediaWithState } from "@/lib/db";
import {
  Flame,
  Tv,
  CheckCircle2,
  Radar,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { SearchBar } from "@/app/components/search-bar";
import { getMediaLink } from "@/lib/date-utils";
import { MediaCard } from "@/app/components/ui/media-card";

export const revalidate = 0;

export default async function HomeHubPage() {
  const allMedia = await getAllMediaWithState();
  const today = new Date().toISOString().split("T")[0];

  // Up Next Queue items
  const upNextMovies = allMedia.filter(
    (m) =>
      m.media_type === "movie" &&
      !m.watch_state?.is_movie_watched &&
      m.status === "Released" &&
      Boolean(m.next_release_date) &&
      m.next_release_date! <= today
  );
  const upNextSeries = allMedia.filter(
    (m) => m.media_type === "tv" && Boolean(m.next_unwatched_episode)
  );
  const upNextList = [...upNextSeries, ...upNextMovies];
  const upNextCount = upNextList.length;

  // Tracked Series
  const trackedSeries = allMedia.filter((m) => m.media_type === "tv");

  // Completed
  const completedItems = allMedia.filter((m) => {
    if (m.media_type === "movie") return Boolean(m.watch_state?.is_movie_watched);
    return Boolean(
      m.total_episodes_count &&
        m.watched_episodes_count &&
        m.total_episodes_count > 0 &&
        m.watched_episodes_count === m.total_episodes_count
    );
  });

  // Radar
  const radarItems = allMedia.filter((m) => {
    if (m.media_type === "movie") {
      if (m.status !== "Released") return true;
      if (m.next_release_date && m.next_release_date > today) return true;
      return false;
    }
    if (m.next_release_date && m.next_release_date > today) return true;
    if (m.status === "In Production" || m.status === "Planned") return true;
    return false;
  });

  return (
    <div className="space-y-10 animate-in fade-in duration-300">
      {/* Centered Hero Search Bar Section */}
      <div className="py-6 flex flex-col items-center justify-center text-center space-y-4 max-w-3xl mx-auto w-full">
        <SearchBar large className="w-full" />
      </div>

      {/* Metrics & Quick Navigation Hub Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <Link
          href="/up-next"
          className="group p-6 rounded-2xl bg-card/80 backdrop-blur-md border border-border/40 transition-all duration-300 shadow-md flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-amber-500/10 text-amber-500 border border-amber-500/20 group-hover:scale-110 transition-transform">
              <Flame className="w-6 h-6" />
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-amber-500 group-hover:translate-x-1 transition-all" />
          </div>
          <div className="mt-6">
            <span className="font-heading font-black text-3xl text-foreground block">
              {upNextCount}
            </span>
            <span className="font-heading font-semibold text-sm text-foreground/90 block mt-1">
              Up Next Queue
            </span>
            <span className="text-xs text-muted-foreground mt-0.5 block">
              Released & ready to binge now
            </span>
          </div>
        </Link>

        <Link
          href="/tracked-series"
          className="group p-6 rounded-2xl bg-card/80 backdrop-blur-md border border-border/40 transition-all duration-300 shadow-md flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 group-hover:scale-110 transition-transform">
              <Tv className="w-6 h-6" />
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-indigo-400 group-hover:translate-x-1 transition-all" />
          </div>
          <div className="mt-6">
            <span className="font-heading font-black text-3xl text-foreground block">
              {trackedSeries.length}
            </span>
            <span className="font-heading font-semibold text-sm text-foreground/90 block mt-1">
              Tracked Series
            </span>
            <span className="text-xs text-muted-foreground mt-0.5 block">
              Actively airing show schedules
            </span>
          </div>
        </Link>

        <Link
          href="/completed"
          className="group p-6 rounded-2xl bg-card/80 backdrop-blur-md border border-border/40 transition-all duration-300 shadow-md flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:scale-110 transition-transform">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-emerald-400 group-hover:translate-x-1 transition-all" />
          </div>
          <div className="mt-6">
            <span className="font-heading font-black text-3xl text-foreground block">
              {completedItems.length}
            </span>
            <span className="font-heading font-semibold text-sm text-foreground/90 block mt-1">
              Completed Titles
            </span>
            <span className="text-xs text-muted-foreground mt-0.5 block">
              Fully watched collection
            </span>
          </div>
        </Link>

        <Link
          href="/radar"
          className="group p-6 rounded-2xl bg-card/80 backdrop-blur-md border border-border/40 transition-all duration-300 shadow-md flex flex-col justify-between"
        >
          <div className="flex items-center justify-between">
            <div className="p-3 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20 group-hover:scale-110 transition-transform">
              <Radar className="w-6 h-6" />
            </div>
            <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-purple-400 group-hover:translate-x-1 transition-all" />
          </div>
          <div className="mt-6">
            <span className="font-heading font-black text-3xl text-foreground block">
              {radarItems.length}
            </span>
            <span className="font-heading font-semibold text-sm text-foreground/90 block mt-1">
              Release Radar
            </span>
            <span className="text-xs text-muted-foreground mt-0.5 block">
              Upcoming movies & seasons
            </span>
          </div>
        </Link>
      </div>

      {/* Up Next Quick Preview Poster Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-heading font-extrabold text-xl flex items-center gap-2">
            Featured Up Next Queue
          </h2>
          <Link
            href="/up-next"
            className="text-xs font-semibold text-primary hover:underline flex items-center gap-1"
          >
            View All Up Next <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {upNextCount === 0 ? (
          <div className="p-8 text-center bg-card/40 border border-border/40 rounded-2xl text-xs text-muted-foreground">
            No pending items in your Up Next queue right now. Use the search bar above to track new titles or seed the demo library!
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-5">
            {upNextList
              .slice(0, 5)
              .map((item) => (
                <MediaCard key={item.id} item={item} hoverTextClass="group-hover:text-primary" />
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
