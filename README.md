# Padauk Studio

A minimal, dark-mode **Solo Art Studio & Creative Lab** built with **Svelte 5**, **SvelteKit**, **TypeScript**, **Modern Pure CSS**, **Phosphor Icons**, and **Supabase**.

Designed to be both an independent artist portfolio and a **reusable starter template** for other artists who want their own self-owned gallery without platform fees.

## Highlights

- **Art-First Dark Gallery:** 2-column masonry on mobile, 5-column masonry on desktop, zero captions under thumbnails, natural aspect ratios with zero layout shift.
- **Modular Sections:** `Artworks` (Home), optional `Lab` showcase for external projects/apps, `About`, and extensible `/admin` CMS (ready for future `Products`).
- **Pure CSS Design System:** Zero Tailwind dependency — built with Svelte scoped `<style>` and a single design token file (`src/styles/tokens.css`).
- **Bilingual Ready:** Built-in `EN` / `MM` switcher powered by Svelte 5 runes (easy to customize or disable).
- **Zero-Server Backend:** Connects directly to Supabase Cloud (PostgreSQL + Single-owner Auth + RLS + Storage) and deploys to Cloudflare Pages.

## Stack

- **Framework:** Svelte 5 + SvelteKit (TypeScript)
- **Styling:** Modern Pure CSS (`src/styles/tokens.css` + scoped component styles)
- **Icons:** Phosphor Icons (`phosphor-svelte`)
- **Backend / Auth / Storage:** Supabase Cloud
- **Hosting:** Cloudflare Pages (`@sveltejs/adapter-cloudflare`)

## Customize for Your Own Studio

1. **Clone or use as template** and install dependencies:
   ```bash
   npm install
   cp .env.example .env
   ```
2. **Edit your studio config** in [`src/lib/config/studio.config.ts`](./src/lib/config/studio.config.ts):
   - Set your `name`, `description`, `defaultLocale`, and feature toggles (`lab`, `products`, `bilingual`).
3. **Swap your brand colors & fonts** in [`src/styles/tokens.css`](./src/styles/tokens.css) (`--bg-base`, `--color-primary`, `--font-display`, `--font-body`).
4. **Replace the logo** in `static/logo-white.svg` and [`src/lib/components/BrandLogo.svelte`](./src/lib/components/BrandLogo.svelte).
5. **Connect Supabase:**
   - Run [`supabase/migrations/20261222000001_initial_schema.sql`](./supabase/migrations/20261222000001_initial_schema.sql) in your Supabase SQL Editor (or automate it via GitHub Actions below).
   - Create your owner account in **Authentication → Users**, disable public signups, and allowlist your User UUID:
     ```sql
     INSERT INTO public.studio_owners (user_id) VALUES ('YOUR-USER-UUID-HERE');
     ```
   - Fill `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` in `.env`.

## Automated Supabase Migrations & Keep-Alive (GitHub Actions)

This repository includes two free GitHub Actions workflows:

- **Auto DB Migrations** ([`.github/workflows/supabase-migrate.yml`](./.github/workflows/supabase-migrate.yml)): Automatically runs new SQL files added under `supabase/migrations/` whenever pushed to `main`. Add these GitHub Actions secrets:
  - `SUPABASE_ACCESS_TOKEN` (from Supabase Account → Access Tokens)
  - `SUPABASE_DB_PASSWORD` (your database password)
  - `SUPABASE_PROJECT_ID` (your project ref ID)
- **Free-Tier Keep-Alive** ([`.github/workflows/supabase-keep-alive.yml`](./.github/workflows/supabase-keep-alive.yml)): Pings `studio_settings` twice a week to prevent Supabase free-tier 7-day auto-pause. Add these GitHub Actions secrets:
  - `PUBLIC_SUPABASE_URL`
  - `PUBLIC_SUPABASE_ANON_KEY`

## Development Commands

```bash
npm run dev      # Start local dev server
npm run check    # Run svelte-check + TypeScript diagnostics
npm run build    # Build for Cloudflare Pages
npm run preview  # Preview production build locally
```

## Versioning & Changelog

This project follows [Semantic Versioning](https://semver.org/) and maintains release notes in [CHANGELOG.md](./CHANGELOG.md).

## License

[MIT](./LICENSE) — free to fork, customize, and host for your own studio.
