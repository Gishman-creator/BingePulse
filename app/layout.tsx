import type { Metadata } from "next";
import { Outfit, DM_Sans } from "next/font/google";
import "./globals.css";
import { ThemeProvider } from "@/app/components/theme-provider";
import { Header } from "@/app/components/header";
import { getSessionUser } from "@/lib/auth-utils";
import { GuestBanner } from "@/app/components/guest-banner";
import { TooltipProvider } from "@/app/components/ui/tooltip";
import { getUserSettings, getAllMediaWithState } from "@/lib/db";
import { Toaster } from "react-hot-toast";

const outfit = Outfit({
  subsets: ["latin"],
  variable: "--font-outfit",
  weight: ["400", "500", "600", "700", "800"],
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  variable: "--font-dm-sans",
  weight: ["400", "500", "700"],
});

export const metadata: Metadata = {
  title: "BingePulse | Media & Episode Tracker",
  description:
    "Track movies, TV show episodes, upcoming release radar, and unwatched queues with zero latency.",
  icons: {
    icon: "/logo_white.svg",
    shortcut: "/logo_white.svg",
    apple: "/logo_white.svg",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, allMedia, sessionUser] = await Promise.all([
    getUserSettings(),
    getAllMediaWithState(),
    getSessionUser(),
  ]);

  const today = new Date().toISOString().split("T")[0];

  // Calculate section counts
  const upNextCount = allMedia.filter((m) => {
    if (m.media_type === "movie") {
      return !m.watch_state?.is_movie_watched && m.status === "Released";
    } else {
      return Boolean(m.next_unwatched_episode);
    }
  }).length;

  const trackedSeriesCount = allMedia.filter((m) => m.media_type === "tv").length;

  const completedCount = allMedia.filter((m) => {
    if (m.media_type === "movie") {
      return m.watch_state?.is_movie_watched;
    } else {
      return (
        m.total_episodes_count &&
        m.watched_episodes_count &&
        m.total_episodes_count > 0 &&
        m.watched_episodes_count === m.total_episodes_count
      );
    }
  }).length;

  const radarCount = allMedia.filter((m) => {
    if (m.next_release_date && m.next_release_date > today) return true;
    if (m.status === "In Production" || m.status === "Planned") return true;
    return false;
  }).length;

  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${outfit.variable} ${dmSans.variable}`}
    >
      <body className="min-h-screen bg-background text-foreground flex flex-col font-body">
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false}>
          <TooltipProvider>
            <GuestBanner isGuest={!sessionUser} />
            <Header
              initialUser={sessionUser ? { email: sessionUser.email, role: sessionUser.role } : null}
              counts={{
                upNext: upNextCount,
                trackedSeries: trackedSeriesCount,
                completed: completedCount,
                radar: radarCount,
              }}
            />
            <Toaster
              position="bottom-right"
              toastOptions={{
                className: "font-body text-xs font-semibold rounded-xl bg-card border border-border/60 text-foreground shadow-lg",
                style: {
                  background: "hsl(var(--card))",
                  color: "hsl(var(--foreground))",
                  border: "1px solid hsl(var(--border))",
                },
              }}
            />
            <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
              {children}
            </main>
            <footer className="border-t border-border/40 py-6 text-center text-xs text-muted-foreground bg-card/20">
              <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
                <span className="font-heading font-semibold text-foreground/80">
                  BingePulse © 2026. All rights reserved.
                </span>
                <span className="text-[11px]">
                  Created by MIGISHA Yvan
                </span>
              </div>
            </footer>
          </TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
