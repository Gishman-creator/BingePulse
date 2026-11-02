import { getSessionUser } from "@/lib/auth-utils";
import { redirect } from "next/navigation";
import { AdminDashboardClient, type TitleCategory } from "./admin-client";
import { getUsers, getAllMediaWithState } from "@/lib/db";
import { getUpNextGroups } from "@/lib/up-next";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "admin") {
    redirect("/");
  }

  const [users, allMedia] = await Promise.all([getUsers(), getAllMediaWithState()]);
  const today = new Date().toISOString().split("T")[0];

  // Map users to clean serializable structure
  const cleanUsers = users.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.role,
    created_at: u.created_at,
  }));

  // Same category rules as the Hub, Up Next, Tracked Series, Completed and Radar pages
  const { watching, remaining } = getUpNextGroups(allMedia, today);

  const trackedSeries = allMedia.filter((m) => m.media_type === "tv");

  const completed = allMedia.filter((m) => {
    if (m.media_type === "movie") return Boolean(m.watch_state?.is_movie_watched);
    return Boolean(
      m.total_episodes_count &&
        m.watched_episodes_count &&
        m.total_episodes_count > 0 &&
        m.watched_episodes_count === m.total_episodes_count
    );
  });

  const radar = allMedia.filter((m) => {
    if (m.media_type === "movie") {
      if (m.status !== "Released") return true;
      if (m.next_release_date && m.next_release_date > today) return true;
      return false;
    }
    if (m.next_release_date && m.next_release_date > today) return true;
    if (m.status === "In Production" || m.status === "Planned") return true;
    return false;
  });

  const names = (items: { title: string }[]) => items.map((m) => m.title);

  const categories: TitleCategory[] = [
    {
      key: "watching",
      label: "Currently Watching",
      group: "Up Next",
      accent: "amber",
      titles: names(watching),
    },
    {
      key: "up-next",
      label: "Up Next",
      group: "Up Next",
      accent: "amber",
      titles: names(remaining),
    },
    { key: "tracked", label: "Tracked Series", accent: "indigo", titles: names(trackedSeries) },
    { key: "completed", label: "Completed", accent: "emerald", titles: names(completed) },
    { key: "radar", label: "Radar", accent: "purple", titles: names(radar) },
    { key: "all", label: "All Titles", accent: "primary", titles: names(allMedia) },
  ];

  return <AdminDashboardClient initialUsers={cleanUsers} categories={categories} />;
}
