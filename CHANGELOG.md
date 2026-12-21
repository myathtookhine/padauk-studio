# Changelog

All notable changes to **Padauk Studio** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- Removed unused GitHub Actions workflows (`.github/workflows/`) and documented Cloudflare Pages direct Git deployment in `README.md`

### Planned
- Image crop modal before WebP upload
- Optional Products and Journal/Notes modules

## [0.2.3] - 2026-12-22

### Added
- Idempotent initial Supabase migration (`supabase/migrations/20261222000001_initial_schema.sql`)
- GitHub Actions workflow `.github/workflows/supabase-migrate.yml` to automatically apply new SQL migrations on push to `main`
- GitHub Actions workflow `.github/workflows/supabase-keep-alive.yml` to prevent Supabase free-tier 7-day auto-pause
- Full Supabase & GitHub Actions setup instructions in `README.md`

## [0.2.2] - 2026-12-22

### Added
- Dynamic Social Links builder in Admin Settings (`/admin/settings`) supporting unlimited links, reordering, custom display names, optional handles, and a 22-icon Phosphor social icon picker (`src/lib/config/social-icons.ts`, `src/lib/components/SocialIcon.svelte`)

### Changed
- Centered the About page at 50% width (`min-width: 520px`) on desktop while keeping full width on mobile and tablet
- Centered the Admin Settings container (`max-width: 640px`)

### Fixed
- Excluded `phosphor-svelte` from Vite `optimizeDeps` in `vite.config.ts` to prevent duplicate Svelte runtime `effect_orphan` errors during dev HMR

## [0.2.1] - 2026-12-22

### Added
- Unified sticky `StudioHeader` across all public pages (`/`, `/artworks/[slug]`, `/lab`, `/about`)
- `4:3` Lab media support for static WebP images, animated GIFs, and short auto-looping MP4/WebM videos (`uploadLabMedia`, `isVideoUrl`)
- Category join and bilingual metadata labels on the Artwork Detail page (`/artworks/[slug]`)

### Changed
- Unified container width (`--container-max: 1120px`) and center-aligned page layouts across Home, Artwork Detail, Lab, and About
- Updated Artworks and Lab grids to 2 columns on mobile and 3 columns on tablet/desktop
- Added distinct `--bg-input` surface and crisp `1px` borders to `Input`, `Textarea`, `Select`, and `InputGroup`

### Fixed
- Hide the `Featured` gallery tab automatically when no published artwork is marked featured
- Bidirectional `i18n.pick()` fallback so artwork metadata filled in only one language still displays in both `EN` and `MM`

## [0.2.0] - 2026-12-22

### Added
- Reusable artist template configuration (`src/lib/config/studio.config.ts`) for studio name, locale defaults, and feature toggles (`lab`, `products`, `bilingual`)
- MIT `LICENSE` and template customization guide in `README.md`
- Complete Supabase SQL schema (`supabase/schema.sql`) with single-owner RLS (`studio_owners`, `is_studio_owner()`), `categories`, `artworks`, `lab_items`, `studio_settings`, and `studio-media` Storage bucket policies
- Supabase Auth store (`src/lib/stores/auth.svelte.ts`), `/admin/login`, and route guard in `/admin/+layout.svelte`
- Client-side WebP image compressor + automatic dimension extractor (`src/lib/utils/image.ts`)
- Modular Admin CMS routes: Overview + 1-click JSON Backup (`/admin`), Artworks CRUD (`/admin/artworks`), Categories CRUD (`/admin/categories`), Lab CRUD (`/admin/lab`), and Studio Settings (`/admin/settings`)
- Public Artwork detail page (`/artworks/[slug]`) with multi-image thumbnail switcher
- Live Supabase hydration for Home gallery (`/`), Lab (`/lab`), and About (`/about`)

## [0.1.0] - 2026-12-22

### Added
- Initial Svelte 5 + SvelteKit + TypeScript project scaffold with `@sveltejs/adapter-cloudflare`
- Brand assets: vector SVG and PNG logos (`logo-white`, `logo-gold`)
- Padauk Dark Design System (`src/styles/tokens.css`, `src/styles/global.css`) built with modern pure CSS (`#1e1e1e` base, `#fab304` Padauk gold primary, `Space Grotesk` display font, `Inter` + `Noto Sans Myanmar` body fonts)
- Bilingual i18n store (`EN` / `MM`) using Svelte 5 runes (`src/lib/i18n/index.svelte.ts`)
- Core UI component library (`BrandLogo`, `Button`, `Input`, `Textarea`, `InputGroup`, `Select`, `Tabs`, `EmptyState`, `Toast`, `FloatingNav`, `MasonryGrid`) using Phosphor Icons (`phosphor-svelte`)
- Responsive 2-column mobile / 5-column desktop aspect-ratio masonry grid (`MasonryGrid.svelte`)
- Public studio route shells (`/`, `/lab`, `/about`) and modular `/admin` design system shell
- Supabase client helper (`src/lib/supabase.ts`), TypeScript domain types (`src/lib/types/studio.ts`), and `.env.example`
