import { MediaGridSkeleton } from "@/app/components/ui/media-card-skeleton";

export default function CompletedLoading() {
  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      <MediaGridSkeleton count={8} />
    </div>
  );
}
