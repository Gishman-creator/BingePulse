import { UnderlyingViewProvider } from "@/app/components/title-panel/underlying-context";
import HomeHubPage from "@/app/(home)/page";
import UpNextPage from "@/app/up-next/page";
import TrackedSeriesPage from "@/app/tracked-series/page";
import CompletedPage from "@/app/completed/page";
import RadarPage from "@/app/radar/page";
import NotificationsPage from "@/app/notifications/page";
import AdminPage from "@/app/admin/page";

/** The page shown behind a title that was opened directly by URL (reload, shared link). */
export function UnderlyingPage({ path, search = "" }: { path: string | null; search?: string }) {
  return (
    <UnderlyingViewProvider value={{ path: path ?? "/", search }}>
      <Page path={path} />
    </UnderlyingViewProvider>
  );
}

function Page({ path }: { path: string | null }) {
  switch (path) {
    case "/up-next":
      return <UpNextPage />;
    case "/tracked-series":
      return <TrackedSeriesPage />;
    case "/completed":
      return <CompletedPage />;
    case "/radar":
      return <RadarPage />;
    case "/notifications":
      return <NotificationsPage />;
    case "/admin":
      return <AdminPage />;
    default:
      return <HomeHubPage />;
  }
}
