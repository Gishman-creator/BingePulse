"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { isTitlePanelOpen } from "@/app/components/title-panel/title-panel-context";
import { MediaWithWatchState } from "@/lib/types";
import { getReleaseYear, getMediaLink } from "@/lib/date-utils";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/app/components/ui/tooltip";

interface MediaCardProps {
  item: MediaWithWatchState;
  hoverTextClass?: string;
}

export function MediaCard({
  item,
  hoverTextClass = "group-hover:text-primary",
}: MediaCardProps) {
  const router = useRouter();
  const href = getMediaLink(item);
  return (
    <div className="relative transition-all duration-300 transform">
      <Link
        href={href}
        onClick={(e) => {
          // While a title is open in the panel, swap it instead of stacking history entries
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
          if (isTitlePanelOpen()) {
            e.preventDefault();
            router.replace(href);
          }
        }}
        className="group block relative transition-all duration-300 hover:-translate-y-1 bg-transparent p-0 border-0 shadow-none"
      >
        {/* Portrait Poster Cover */}
        <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-muted shadow-lg transition-all duration-300">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={item.poster_path || item.backdrop_path || ""}
            alt={item.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        </div>

        {/* Title Under Poster */}
        <div className="mt-2.5 px-0.5 flex flex-col items-start text-left w-full">
          <Tooltip>
            <TooltipTrigger asChild>
              <h3 className={`font-heading font-extrabold text-sm text-foreground transition-colors line-clamp-1 w-full cursor-pointer ${hoverTextClass}`}>
                {item.title}
              </h3>
            </TooltipTrigger>
            <TooltipContent className="max-w-xs p-2 text-xs font-semibold whitespace-normal bg-popover text-popover-foreground border border-border/60">
              {item.title}
            </TooltipContent>
          </Tooltip>
          {getReleaseYear(item) && (
            <span className="text-[11px] font-medium text-muted-foreground mt-0.5">
              {getReleaseYear(item)}
            </span>
          )}
        </div>
      </Link>
    </div>
  );
}

