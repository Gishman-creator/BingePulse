"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search, Plus, Loader2, Film, Tv, Check, Sparkles, Clapperboard } from "lucide-react";
import { addMediaAction } from "@/app/actions/media-actions";
import { TmdbSearchResult } from "@/lib/types";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/app/components/ui/tooltip";
import { formatShortDate, getMediaLink } from "@/lib/date-utils";
import { toast } from "react-hot-toast";

interface SearchBarProps {
  large?: boolean;
  className?: string;
}

export function SearchBar({ large = false, className = "" }: SearchBarProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TmdbSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [addedIds, setAddedIds] = useState<Set<number>>(new Set());
  const [addingId, setAddingId] = useState<number | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (query.trim().length >= 2) {
        setLoading(true);
        try {
          const res = await fetch(`/api/search?q=${encodeURIComponent(query.trim())}`);
          if (!res.ok) throw new Error(`Search failed (${res.status})`);
          setResults((await res.json()) || []);
        } catch (err) {
          console.error("Search error:", err);
          setResults([]);
        } finally {
          setLoading(false);
          setIsOpen(true);
        }
      } else {
        setResults([]);
        setIsOpen(false);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleAdd = async (item: TmdbSearchResult) => {
    setAddingId(item.id);
    const res = await addMediaAction(item.id, item.media_type);
    setAddingId(null);
    if (res.error === "AUTH_REQUIRED") {
      toast.error(res.message || "Please log in to add media.");
      return;
    }
    if (res.success || res.id) {
      setAddedIds((prev) => new Set(prev).add(item.id));
      router.refresh();
    }
  };

  return (
    <div className={`relative w-full ${large ? "max-w-2xl" : "max-w-md"} ${className}`} ref={dropdownRef}>
      <div className="relative">
        <Search className={`absolute left-4 top-1/2 -translate-y-1/2 text-muted-foreground ${large ? "w-5 h-5" : "w-4 h-4"}`} />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => query.trim().length >= 2 && setIsOpen(true)}
          placeholder="Search movies, TV shows (e.g. Severance, Dune)..."
          className={`w-full pl-12 pr-12 bg-card/80 hover:bg-card focus:bg-card border border-border/60 focus:border-primary rounded-2xl outline-none transition-all placeholder:text-muted-foreground/70 ${large
              ? "py-4 text-base sm:text-lg shadow-md focus:shadow-md border-border/80"
              : "py-2 text-sm shadow-sm"
            }`}
        />
        {loading ? (
          <div className={`absolute ${large ? "right-5" : "right-3.5"} top-1/2 -translate-y-1/2 flex items-center justify-center pointer-events-none`}>
            <Loader2 className={`text-primary animate-spin ${large ? "w-5 h-5" : "w-4 h-4"}`} />
          </div>
        ) : query ? (
          <button
            onClick={() => {
              setQuery("");
              setIsOpen(false);
            }}
            className={`absolute ${large ? "right-4" : "right-3"} top-1/2 -translate-y-1/2 text-xs font-semibold text-muted-foreground hover:text-foreground px-2 py-1 rounded-lg bg-muted/40 transition-colors`}
          >
            ESC
          </button>
        ) : null}
      </div>

      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-card/95 backdrop-blur-xl border border-border/60 rounded-2xl shadow-md overflow-hidden z-50 max-h-[420px] custom-scrollbar flex flex-col">
          <div className="divide-y divide-border/20 overflow-y-auto">
            {results.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No matching media titles found. Try another search query!
              </div>
            ) : (
              results.map((item) => {
                return (
                  <div
                    key={`${item.media_type}-${item.id}`}
                    onClick={() => {
                      router.push(getMediaLink(item));
                      setIsOpen(false);
                    }}
                    className="hover:bg-card-hover/80 transition-colors flex items-stretch gap-3 group overflow-hidden h-20 cursor-pointer"
                  >
                    <div className="relative w-14 flex-shrink-0 bg-muted overflow-hidden">
                      {item.poster_path ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          src={item.poster_path}
                          alt={item.title || item.name || "Poster"}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-muted-foreground bg-muted/40">
                          {item.media_type === "movie" ? (
                            <Clapperboard className="w-5 h-5" />
                          ) : (
                            <Tv className="w-5 h-5" />
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex-1 min-w-0 py-2 pr-3 flex flex-col justify-center text-left">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-heading font-semibold text-sm truncate group-hover:text-primary transition-colors text-left">
                          {item.title || item.name}
                          {item.release_date ? ` (${item.release_date.split("-")[0]})` : ""}
                        </span>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="text-primary flex-shrink-0 cursor-help">
                                {item.media_type === "movie" ? (
                                  <Clapperboard className="w-3.5 h-3.5 text-amber-400" />
                                ) : (
                                  <Tv className="w-3.5 h-3.5 text-indigo-400" />
                                )}
                              </span>
                            </TooltipTrigger>
                            <TooltipContent>
                              {item.media_type === "movie" ? "Movie" : "TV Serie"}
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>

                        {process.env.NEXT_PUBLIC_SHOW_TMDB_ID === "true" && (
                          <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-muted/60 text-muted-foreground border border-border/60">
                            ID: {item.id}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2 text-left">
                        {item.overview || "No overview available."}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
