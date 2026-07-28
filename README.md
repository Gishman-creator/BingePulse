# BingePulse — Next.js 15 Media, Series & Anime Tracker

**BingePulse** is a modern, zero-latency web application built for tracking movies, TV series, anime, episode release schedules, unwatched queues, and watch history. Designed with rich aesthetics, sleek glassmorphism, dynamic animations, and seamless dark mode support.

---

## Features & Application Flow

### 1. Up Next Queue
- Automatically surfaces released movies you haven't watched yet.
- Identifies the next unwatched episode for every active TV show and anime series in your collection.
- Offers one-click watch status toggling with instant progress updates.

### 2. Tracked Series & Anime
- Tracks actively airing TV shows and anime schedules.
- Automatic episode syncing for un-aired or newly released episodes.
- Normalizes multi-season anime titles into clear, structured episode lists.

### 3. Completed Titles
- Dedicated hub displaying fully watched movies and completed TV/anime series.
- Filter by media type (Movies vs. TV Series) with instant count badges.

### 4. Release Radar
- Tracks upcoming movie releases and upcoming TV/anime season dates.
- Interactive countdowns displaying exactly how many days remain until air dates.

### 5. TMDb Live Search
- Real-time search for movies, TV series, and anime with instant poster previews.
- Interactive tooltips showing media type (`Movie` or `TV Serie`) rendered via portal with high z-index to avoid overflow clipping.
- Direct quick-track and detailed view navigation.

### 6. User Authentication & Guest Access
- **Admin Account**: `MIGISHA Yvan`.
- Integrated Google OAuth Sign-in & Custom Authentication.
- **Unauthenticated Guest Banner**: Top notification banner that informs guests of read-only access while restricting database-writing actions (tracking, watching, deleting).

---

## Technology Stack & APIs

- **Framework**: Next.js 15 (App Router, React Server Components, Server Actions)
- **Styling**: Vanilla CSS & TailwindCSS (custom design tokens, Outfit & DM Sans Google Fonts)
- **Database**: SQLite / libSQL (`@libsql/client`) with zero-latency local database storage
- **Icons**: Lucide React icons
- **Notifications**: React Hot Toast

### External APIs Integrated
1. **TMDb (The Movie Database) API**: Fetches media metadata, backdrop images, poster paths, genres, runtime, and episode release dates.
2. **MDBList API**: Aggregates IMDb ratings, Rotten Tomatoes tomato scores, and Metacritic scores.
3. **TVMaze REST API**: Keyless public REST API used as fallback for TV show and anime episode schedules.
4. **Google OAuth 2.0**: For Google user login and authentication.

---

## Database Architecture & Environment Switching

BingePulse supports dual database environments switched via the `IS_PROD` environment variable:

- **Production Mode (`IS_PROD="true"`)**:
  - Connects to `lib/bingepulse_prod.db`.
  - Initialized with **0 media titles** and pre-configured for admin **MIGISHA Yvan** (`yvanmigisha@gmail.com`).
- **Development Mode (`IS_PROD="false"`)**:
  - Connects to `lib/bingepulse_dev.db`.
  - Preserves local test data and demo libraries for development work.

---

## Getting Started & Installation

### Prerequisites
- **Node.js**: v18.17.0 or higher
- **npm** or **yarn** / **pnpm**

### Installation

1. **Clone the repository**:
   ```bash
   git clone https://github.com/your-username/BingePulse.git
   cd BingePulse
   ```

2. **Install dependencies**:
   ```bash
   npm install
   ```

3. **Configure Environment Variables**:
   Create a `.env.local` file in the root directory:
   ```env
   # TMDb API Key
   TMDB_API_KEY="your_api_key"

   # MDBList API Key (Optional)
   MDBLIST_API_KEY="your_api_key"

   # TVMaze API Key (Optional)
   TVMAZE_API_KEY="your_api_key"

   # UI Settings for Debugging
   SHOW_TMDB_ID="false"
   NEXT_PUBLIC_SHOW_TMDB_ID="false"

   # Google OAuth Client ID
   NEXT_PUBLIC_GOOGLE_CLIENT_ID="your_client_id"

   # Environment Switch ("true" for production DB, "false" for dev DB)
   IS_PROD="false"
   NEXT_PUBLIC_IS_PROD="false"
   ```

4. **Run the Development Server**:
   ```bash
   npm run dev
   ```

5. **Open in Browser**:
   Navigate to [http://localhost:3000](http://localhost:3000) in your web browser.

---

## License
Created by **MIGISHA Yvan**. All rights reserved.
