export type MediaType = "movie" | "tv";

export type MediaStatus =
  | "In Production"
  | "Released"
  | "Returning Series"
  | "Ended"
  | "Canceled"
  | "Planned";

export interface MediaItem {
  id: number;
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string | null;
  status: MediaStatus | string;
  next_release_date: string | null;
  genres?: string | null;
  runtime?: string | null;
  imdb_rating?: string | null;
  tomatoes_rating?: string | null;
  popcorn_rating?: string | null;
  tmdb_rating?: string | null;
  metacritic_rating?: string | null;
  anime_rating?: string | null;
  certification?: string | null;
  age_rating?: number | string | null;
  created_at?: string;
}

export interface UserWatchState {
  id: number;
  media_id: number;
  is_movie_watched: boolean;
  last_watched_season: number;
  last_watched_episode: number;
  updated_at: string;
}

export interface EpisodeWatchHistory {
  id: number;
  media_id: number;
  season_number: number;
  episode_number: number;
  is_watched: boolean;
  air_date: string | null;
  name?: string | null;
  overview?: string | null;
  still_path?: string | null;
}

export interface UserSettings {
  id: number;
  user_name: string;
  email: string;
  notify_email: boolean;
  notify_browser: boolean;
  notify_on_release_day: boolean;
  notify_days_before: number;
  default_view: "grid" | "compact";
  last_checkup_date?: string | null;
}

// Joined types for easy UI rendering
export interface MediaWithWatchState extends MediaItem {
  watch_state?: UserWatchState;
  episodes?: EpisodeWatchHistory[];
  total_episodes_count?: number;
  watched_episodes_count?: number;
  next_unwatched_episode?: EpisodeWatchHistory | null;
}

// TMDb Search Result
export interface TmdbSearchResult {
  id: number;
  title?: string;
  name?: string;
  media_type: "movie" | "tv";
  poster_path: string | null;
  backdrop_path: string | null;
  overview: string;
  release_date?: string;
  first_air_date?: string;
  vote_average?: number;
  status?: string;
  genres?: string;
  runtime?: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  type: "new_season" | "episode_air" | "movie_release" | "general";
  media_id: number | null;
  poster_path?: string | null;
  media_title?: string | null;
  media_type?: "movie" | "tv" | null;
  is_read: boolean;
  created_at: string;
}

export interface User {
  id: number;
  email: string;
  password_hash: string | null;
  role: "admin" | "user";
  created_at: string;
}

export interface SessionUser {
  email: string;
  role: "admin" | "user";
}


