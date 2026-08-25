import Link from "next/link";
import { GripVertical } from "lucide-react";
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
  showDragHandle?: boolean;
  isDraggable?: boolean;
  onDragStart?: (e: React.DragEvent) => void;
  onDragOver?: (e: React.DragEvent) => void;
  onDrop?: (e: React.DragEvent) => void;
  onDragEnd?: (e: React.DragEvent) => void;
  onTouchStart?: (e: React.TouchEvent) => void;
  onTouchMove?: (e: React.TouchEvent) => void;
  onTouchEnd?: (e: React.TouchEvent) => void;
  isDragging?: boolean;
}

export function MediaCard({
  item,
  hoverTextClass = "group-hover:text-primary",
  showDragHandle = false,
  isDraggable = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
  isDragging = false,
}: MediaCardProps) {
  return (
    <div
      onDragOver={onDragOver}
      onDrop={onDrop}
      className={`relative transition-all duration-300 transform ${
        isDragging
          ? "opacity-40 scale-95 ring-2 ring-primary/60 rounded-2xl shadow-2xl z-20"
          : "opacity-100 scale-100"
      }`}
    >
      <Link
        href={getMediaLink(item)}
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

          {/* Drag Handle Icon on top-right of cover image */}
          {showDragHandle && (
            <div
              draggable={isDraggable}
              onDragStart={(e) => {
                e.stopPropagation();
                if (onDragStart) onDragStart(e);
              }}
              onDragEnd={(e) => {
                e.stopPropagation();
                if (onDragEnd) onDragEnd(e);
              }}
              onTouchStart={(e) => {
                e.stopPropagation();
                if (onTouchStart) onTouchStart(e);
              }}
              onTouchMove={(e) => {
                e.stopPropagation();
                if (onTouchMove) onTouchMove(e);
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                if (onTouchEnd) onTouchEnd(e);
              }}
              className="absolute top-2 right-2 p-1.5 rounded-lg bg-black/70 backdrop-blur-md text-white/90 hover:text-white hover:bg-black/90 transition-all border border-white/20 shadow-md cursor-grab active:cursor-grabbing z-30 select-none touch-none"
              title="Drag to rearrange card"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
            >
              <GripVertical className="w-3.5 h-3.5" />
            </div>
          )}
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

