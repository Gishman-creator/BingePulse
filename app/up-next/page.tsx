import { getAllMediaWithState } from "@/lib/db";
import { getSessionUser } from "@/lib/auth-utils";
import { Flame, LibraryBig } from "lucide-react";
import { DraggableCategoryGrid } from "@/app/components/ui/draggable-category-grid";

export const revalidate = 0;

export default async function UpNextPage() {
  const allMedia = await getAllMediaWithState();
  const user = await getSessionUser();
  const isLoggedIn = Boolean(user);
  const today = new Date().toISOString().split("T")[0];

  const unwatchedMovies = allMedia.filter(
    (m) =>
      m.media_type === "movie" &&
      !m.watch_state?.is_movie_watched &&
      m.status === "Released" &&
      Boolean(m.next_release_date) &&
      m.next_release_date! <= today
  );

  const unwatchedSeries = allMedia.filter(
    (m) => m.media_type === "tv" && Boolean(m.next_unwatched_episode)
  );

  const upNextItems = [...unwatchedSeries, ...unwatchedMovies];
  const totalUpNext = upNextItems.length;

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Page Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border/40">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="font-heading font-extrabold text-2xl sm:text-3xl">Up Next Queue</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            Released movies and freshly aired show episodes ready to watch
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-xl bg-card border border-border/60 shadow-sm self-start md:self-auto">
          <LibraryBig className="w-4 h-4 text-primary" />
          <span>{totalUpNext} Ready to Binge</span>
        </div>
      </div>

      {totalUpNext === 0 ? (
        <div className="p-12 text-center bg-card/40 border border-border/40 rounded-3xl space-y-3">
          <Flame className="w-12 h-12 text-muted-foreground/40 mx-auto" />
          <h3 className="font-heading font-bold text-lg">Your Up Next Queue is Clear!</h3>
          <p className="text-xs text-muted-foreground max-w-md mx-auto">
            You are completely caught up on all released movies and show episodes. Use the search bar above to track new titles!
          </p>
        </div>
      ) : (
        <DraggableCategoryGrid
          items={upNextItems}
          isLoggedIn={isLoggedIn}
          categoryKey="up_next"
          hoverTextClass="group-hover:text-primary"
        />
      )}
    </div>
  );
}

