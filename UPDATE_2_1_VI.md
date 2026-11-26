# AniMatch 2.1 — Mode-first onboarding, swipe, vibe radar, YouTube trailers

## What changed

1. **Onboarding redesigned**: choose `Eye-Candy First`, `Content First`, or `Lapsed User` in large cards. Optional searchable genre and visual tag filters are below the mode selector. The user can start with no preselected genre; the engine will learn from swipes.
2. **Modes persist** in the `profiles.mode` column. `Eye-Candy First` increases visual weighting, `Content First` increases semantic weighting. `Lapsed User` uses recency-aware weight reduction for interactions older than 14 days. Lapsed mode is NOT a synthetic time-skip: the current browser user must genuinely have persisted history and a gap for the time-aware behavior to matter.
3. **Actual Tinder-style gesture UI**: right=Like, left=Pass, up=Watched. Supports pointer dragging (mouse/touch/pen) with threshold + flying animation. Left/right/up arrow keys work for keyboard access. No Like/Pass/Watched buttons in Swipe Mode. Undo and Watchlist controls remain.
4. **Vibe Radar**: powered by actual likes stored in PostgreSQL (`GET /api/vibe`), with one vertex per unique liked genre, magnitude proportional to Like count. At 1 or 2 genres it displays a point/line, becoming a polygon at 3 or more. SVG reanimates after each relevant response. Pass and Watched do not add vertices.
5. **Visual vocabulary expanded**: existing dataset has 105 artstyle tags and ~3k fine-grained visual tags. API lists all corpus artstyle tags and frequent visually meaningful tags, searchable in onboarding and Preferences. Choosing them feeds the matching vector, not an unsupported fabricated tag taxonomy.
6. **YouTube trailer embedded** on active swipe card and anime details: backend fetches Jikan's anime record using the dataset's exact `mal_id`. YouTube privacy-enhanced player embeds only when an authoritative video ID is available. No arbitrary search-to-video match.
7. **Higher-resolution poster when available**: backend uses Jikan's large source image variants for the active swipe card, falling back to the dataset poster. Resolution is *not guaranteed to be full HD*. Catalog grid continues to use the dataset poster to avoid thousands of calls.

## How to update an existing AniMatch 2.0 installation

1. Stop `npm run dev`.
2. Back up your project and keep your `.env`; replace the source with this ZIP.
3. PostgreSQL must be running, either via Docker Compose or installed locally. `.env` must define a working `DATABASE_URL`.
4. From the project root:

```powershell
npm install
npm run db:init
npm run dev
```

`npm run db:init` adds the new `mode` column to existing `profiles` without deleting existing data. `db:import` is **not required** if you already imported the same anime dataset previously. To reinstall the anime dataset:

```powershell
npm run db:import
```

If you have never installed the database, create `.env` based on `.env.example`, start PostgreSQL and run both `npm run db:init` and `npm run db:import`.

## API additions

- `GET /api/vibe` (anonymous session required) — counts of liked genres and latest liked genres.
- `GET /api/anime/:id/media` (public) — `{imageUrl, trailerYoutubeId, source, imageQuality}`. Uses Jikan only on demand; in-memory caching; third-party requests are queued to avoid bursts.

## Limitations and honest scope

- No actual PostgreSQL + Fastify + React integration test could be executed in the artifact-building environment because Node dependencies were not available in the npm offline cache. The TS engine compiles and source TS/TSX syntax has been checked, but full UI/server operation must be verified on the local Windows computer.
- Full HD is not guaranteed for every cover: Jikan's largest image may still be low resolution. Original resolution depends on the upstream source and publisher; no fake upscaling.
- YouTube trailer can be unavailable or restricted from embedding; fallback is an official MAL page link.
- Anime visual tags are sparse/noisy, so Eye-Candy First is limited by dataset tag coverage. No unverified claims about taste prediction quality.
- User profile currently relies on local browser anonymous session, not login authentication.
- No live browser visual QA was possible in this environment.

## Troubleshooting

- `docker is not recognized`: install Docker Desktop or run PostgreSQL directly; see `QUICKSTART_VI.md`. This is unrelated to TypeScript source.
- Old profile missing `mode`: re-run `npm run db:init`, then reload browser.
- Trailer shows no video: some MAL entries have no valid YouTube trailer ID, or the external API is unavailable.
- Some anime poster appears blurred: the source does not provide sufficient pixel resolution, so CSS cannot fix it.
