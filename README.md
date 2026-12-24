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
   - **Fresh project:** paste and run [`supabase/schema.sql`](./supabase/schema.sql) in your Supabase SQL Editor. It bundles every migration in order (all idempotent).
   - **Existing project:** run any new files in [`supabase/migrations/`](./supabase/migrations/) in timestamp order, or use `npx supabase db push`.
   - Create your owner account in **Authentication → Users**, disable public signups, and allowlist your User UUID:
     ```sql
     INSERT INTO public.studio_owners (user_id) VALUES ('YOUR-USER-UUID-HERE');
     ```
   - Fill `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_ANON_KEY` in `.env`.

## Deploy to Cloudflare Pages

1. Open **Cloudflare Dashboard → Workers & Pages → Create → Pages → Connect to Git** and select your repository.
2. Set build settings:
   - **Framework preset:** `SvelteKit` (or `None`)
   - **Build command:** `npm run build`
   - **Build output directory:** `.svelte-kit/cloudflare`
3. Add Environment Variables (Production & Preview):
   - `PUBLIC_SUPABASE_URL`
   - `PUBLIC_SUPABASE_ANON_KEY`
4. Click **Save and Deploy**. Every push to `main` will automatically build and deploy on Cloudflare Pages.

## Database Migrations

SQL migrations live in [`supabase/migrations/`](./supabase/migrations/). When adding new modules (e.g. Products or Journal), add a new timestamped, idempotent `.sql` file there and apply it in the Supabase SQL Editor or locally with `npx supabase db push`.

After adding a migration, regenerate the bundled fresh-install schema:

```bash
npm run db:schema   # Rebuilds supabase/schema.sql from all migrations
```

## Development Commands

```bash
npm run dev      # Start local dev server
npm run check    # Run svelte-check + TypeScript diagnostics
npm run lint     # Run ESLint across TS and Svelte files
npm test         # Run Vitest unit tests
npm run build    # Build for Cloudflare Pages
npm run preview  # Preview production build locally
```

To enable the local Git `pre-commit` hook (runs `check`, `lint`, and `test` before every commit):

```bash
git config core.hooksPath .githooks
```

## Versioning & Changelog

This project follows [Semantic Versioning](https://semver.org/) and maintains release notes in [CHANGELOG.md](./CHANGELOG.md).

## License

[MIT](./LICENSE) — free to fork, customize, and host for your own studio.
