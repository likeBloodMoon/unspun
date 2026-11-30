# Unspun

**Local-first, privacy-first animated music recaps.** Turn your Spotify streaming history—or your ListenBrainz and Last.fm scrobbles—into a customizable 8-slide Wrapped experience with real music previews and print-sharp shareable posters. Zero backend, zero data uploads.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Version](https://img.shields.io/badge/version-0.6.0-d2ff28.svg)
![Stack](https://img.shields.io/badge/React_19_+_Vite_+_TypeScript-111116.svg)

---

## Features (`v0.6`)

- **Adaptive Cover-Art Color Extraction:** Samples dominant vibrant hues directly from your #1 Artist's real cover art on a tiny offscreen canvas so your WebGL backdrop, Top Artists slide, and Audio Aura orb adapt to your music's actual palette.
- **Cinematic 2-Beat Reveals:** Suspense-to-drop pacing with expanding shockwave rings on hero stat reveals.
- **Tactile 3D Tilting Artwork & Holographic Foil Posters:** Real-time cursor-tracking 3D perspective tilt + specular reflection on hero cover art, plus iridescent holographic foil on the Poster Studio preview.
- **Your Audio Aura Slide:** Breathing multi-color aura orb sculpted from your chronotype, loyalty, discovery ratio, and cover palette.
- **Your 4 Seasons Grid:** 2×2 seasonal soundtrack breakdown (**Winter / Spring / Summer / Fall**) showing the #1 artist and anthem for every season.
- **Canvas Confetti & Music-Reactive Beat Pulse:** 60fps confetti explosion when you nail *Guess Your #1* and a live breathing halo synced to soundtrack playback.

- **"Guess Your #1" Interactive Reveal:** Tap your pick from 3 shuffled contenders before unveiling your #1 Artist leaderboard.
- **Top Artist Sprint:** Animated month-by-month racing bar chart showing which artist held the `#1` crown from Jan → Dec with live spring overtaking and interactive month scrubbing.
- **Zero-Server Friend Blend (`UNSPUN1:`):** Generate a compact share code or `#blend=` link (Top 20 artists + chronotype only, zero raw history) to compare taste compatibility %, shared obsessions, and chronotype sync with friends.
- **1-Click `VITE_SPOTIFY_CLIENT_ID` Mode:** Set `VITE_SPOTIFY_CLIENT_ID` in Vercel/Cloudflare Pages environment variables to enable a clean single-button **Connect with Spotify** flow.
- **Mobile-First Soundtrack Player:** Persistent single-element HTML5 Audio engine engineered for iOS Safari & Android Chrome with synchronous gesture unlock and a floating mobile Now Playing pill.

- **Universal Music Escape & Stitching:**
  - Client-side file import adapters for **Spotify** (Extended & 1-Year ZIP/JSON), **Apple Music** Play Activity CSV, **Last.fm** CSV exports, **ListenBrainz** JSON/JSONL dumps, and **YouTube Music** Google Takeout JSON.
  - **Cross-Source Deduplication:** Merge multiple archives into one continuous lifetime timeline (deduplicating via normalized `(track, artist, minute_bucket)` keys while preserving the highest-fidelity play record).
  - **Era Comparison Slide:** Side-by-side animated comparison (*"2023 You vs. 2026 You"*) showing taste drift, artist turnover, listening-clock shifts, and ride-or-die survivors.

- **Local IndexedDB Vault:** Uploaded archives and live syncs persist locally in IndexedDB for instant reloads—paired with a visible 1-click **Wipe All Local Data** button on both the landing page and Explorer dashboard.
- **Time Travel Controls:** Switch instantaneously between any single year, **All-Time**, seasonal presets (e.g., *Summer 2026*, *Last 90 Days*), or custom From/To date ranges across both the Story Player and Explorer.
- **Post-Story Explorer Dashboard:**
  - Interactive GitHub-style **Daily Listening Heatmap** (hover for daily totals & top artist; click any day to filter Play History).
  - **Searchable & Sortable Play History Table** paginated smoothly for large archives.
  - **Artist Deep-Dive Panel** (first heard date, first track, longest consecutive streak, 12-month sparkline, and top 10 tracks).
  - **First-Discovery Timeline** tracing when your favorite artists first entered your rotation.
- **Opt-In Keyless Cover Art:** Off by default. When toggled on in the Explorer, fetches artwork strictly for the visible Top 10 items via a rate-limited queue cached in IndexedDB.

- **3 Ways to Load Your Music:**
  - **Spotify ZIP Drop (100% Offline):** Drag and drop your Spotify **Extended Streaming History** (`Streaming_History_Audio_*.json`) or **1-Year Account Data** (`StreamingHistory_music_*.json`) `.zip`/`.json` files. Decompressed and parsed off the main thread via `fflate` inside a dedicated **Web Worker**.
  - **Spotify Live Connect (Browser PKCE OAuth):** Bring your own free Spotify Developer Client ID to pull your live Top Artists, Top Tracks, real cover art, and recent plays across **Last 4 Weeks**, **Last 6 Months**, and **Last ~1 Year** directly in your browser.
  - **1-Click ListenBrainz & Last.fm Sync:** Enter a ListenBrainz username (no API key needed) or a Last.fm username + API key to fetch real timestamped listening history automatically.
- **Instant Randomized Demo:** Click **Play Demo Wrapped** on the landing page to experience the full animated story immediately with a randomized multi-year dataset (press `R` or click **Shuffle** anytime for a fresh profile).
- **8-Slide Motion Story Player:**
  1. **The Scale** — Rolling odometer totals, hours, unique artists/tracks, and your single loudest day.
  2. **Top 5 Artists** — Hero spotlight with artist portraits and full-width kinetic leaderboard.
  3. **Top 5 Tracks** — Editorial tracklist with album art, animated equalizer, and single-day binge callout.
  4. **The Obsession Streak** — Longest consecutive-day artist streak with a daily intensity pulse graph.
  5. **Listening Clock (Chronotype)** — Animated 24-hour radial sunburst clock bucketed in your local timezone.
  6. **Skip Rate vs. Loyalty** — Split-screen contrast between your fastest-skipped track and highest-completion artist *(Extended History)*.
  7. **Discovery vs. Comfort** — Proportional animated split between newly discovered artists and returning favorites.
  8. **Shareable Poster Studio** — Live WYSIWYG preview and 1-click offscreen **HTML5 `<canvas>`** PNG export at exact **`1080×1920`** (9:16 Stories) and **`1200×630`** (Social) resolutions with zero watermarks across **4 art directions**: *Acid Editorial*, *Midnight Vinyl*, *Paper Zine*, and *Brutalist Mono*.
- **Real Crossfading Soundtrack:** Plays distinct 30-second audio previews from your top songs across every slide with smooth dual-deck crossfading, a live **Now Playing** pill, and a persistent volume slider.
- **Native Story UX:** Segmented auto-advancing progress bar, press-and-hold pause (touch + `Space`), keyboard (`←`/`→`) and swipe navigation, GPU-accelerated WebGL fluid shader backdrop, and full `prefers-reduced-motion` support.

---

## Quickstart

### Local Development
```bash
npm install
npm run dev
```
Open **`http://127.0.0.1:5173/`** in your browser.

### Production Build & Tests
```bash
npm test
npm run build
```

### Self-Hosted Docker (`~15 MB` static image)
```bash
docker compose up -d
# Open http://localhost:8080
```

### Cloudflare Pages Deployment
Connect this repository to **Cloudflare Pages** with:
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Node version:** `22` (or `20+`)

---

## Network Transparency

In default **ZIP Drop** and **Demo** modes, Unspun makes **0 outbound network requests** for your data (all fonts are self-hosted via `@fontsource`, and all ZIP parsing, analytics, and PNG rendering run locally in your browser).

| Host | Purpose | Default State |
| :--- | :--- | :--- |
| *(none)* | **ZIP Drop & Demo analytics/rendering:** Runs 100% locally in your browser. | Default (`0` requests) |
| `itunes.apple.com` / Apple CDN | **Optional Story Soundtrack:** Looks up 30-second song previews when audio playback is unmuted. | Active while audio is unmuted (mute anytime) |
| `accounts.spotify.com`, `api.spotify.com`, `i.scdn.co` | **Opt-In Spotify Live (PKCE):** Only contacted if you click **Connect Spotify** with your own Client ID. Tokens stay in browser `sessionStorage` only. | Off by default |
| `api.listenbrainz.org` | **Opt-In ListenBrainz Sync:** Only contacted if you enter a username and click **Sync & Unwrap Now**. | Off by default |
| `ws.audioscrobbler.com` | **Opt-In Last.fm Sync:** Only contacted if you enter a username + API key and click **Sync & Unwrap Now**. | Off by default |

---

## Non-Goals & Known Limitations (`v0.1`)

- **No cloud accounts, servers, or telemetry:** Your listening history never leaves your browser.
- **Spotify Web API limits:** Spotify's API does not expose full-year stream counts, exact milliseconds, or skip history, and Development Mode apps are limited by Spotify to 5 allowlisted users. For complete lifetime history and skip stats, upload your **Spotify Extended Streaming History ZIP**.
- **Local persistence (`v0.2`):** Archives are currently held in browser memory only; IndexedDB local caching and the post-story Explorer dashboard are planned for `v0.2`.

---

## Roadmap

- **`v0.1`** — Core Spotify ZIP Web Worker ingest, 8-slide Story Player, WebGL backdrop, real music previews, Spotify Live PKCE, ListenBrainz/Last.fm sync, and 4-theme Canvas PNG export.
- **`v0.2`** — IndexedDB local vault with 1-click wipe, custom date ranges, and post-story Explorer dashboard (daily heatmap + searchable play history).
- **`v0.4`** — Apple Music CSV, YouTube Music Takeout, cross-source deduplication, and Era Comparison slide.
- **`v0.7`** — Optional self-hosted Go sidecar for Navidrome, Jellyfin, Koito, and Maloja + 9:16 WebM/MP4 video reel export and live SVG badges.
- **`v1.0`** — 1M+ play stress testing, WCAG/i18n polish, Adapter SDK, and Unraid/Traefik templates.

---

## License

Released under the [MIT License](LICENSE).
