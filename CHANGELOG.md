# Changelog

All notable changes to **Padauk Studio** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed
- **Real Unique Visitors & Full Device Analytics:**
  - Replaced per-tab `sessionStorage` visitor counting with persistent anonymous visitor IDs hashed server-side (`SHA-256`) into `analytics_visitors_daily` via `supabase/migrations/20261224000003_unique_visitors.sql` (one-time reset of legacy session traffic counters)
  - Added accurate client detection (`src/lib/utils/device.ts`) for Device (`Mobile`, `Tablet`, `Desktop`, `TV / Console`, `Other`), OS (`iOS`, `iPadOS`, `Android`, `HarmonyOS`, `Windows`, `macOS`, `Linux`, `ChromeOS`, `Other`), and Browser (including in-app browsers like Facebook, Messenger, Instagram, TikTok, Telegram, Viber, LINE)
  - Updated admin Analytics dashboard & chart to display true unique visitors, New vs Returning visitors, and unique-visitor breakdowns by Device, OS, Browser, and Language

### Security
- Hardened public analytics against referrer spam (`supabase/migrations/20261224000002_harden_analytics_referrers.sql`): referrers must be `Direct` or a valid hostname (otherwise bucketed as `Other`), distinct referrers capped at 100/day, NULL page types ignored, and a `NOT VALID` format check constraint added on `analytics_referrers_daily`

### Fixed
- `supabase/schema.sql` is now auto-generated from all migrations via `npm run db:schema` (previously missing multi-category, category protection, and analytics schema); README setup steps updated accordingly

### Added
- **Testing & Linting:**
  - Added Vitest (`npm test`, `npm run test:watch`) with unit tests for `slug.ts`, `device.ts`, `analytics.ts`, `image.ts`, and `artwork.ts`
  - Added ESLint flat config (`eslint.config.js`, `npm run lint`) for TypeScript and Svelte 5
  - Added local Git `pre-commit` hook (`.githooks/pre-commit`) running `check`, `lint`, and `test` before each commit
- **Design System v2 Custom Components:**
  - Semantic CSS tokens for `warning` (`#f5a623`) and `info` (`#64b5f6`) alongside custom validation states (`default`, `success`, `warning`, `danger`) with tinted borders, inline messages, and Phosphor status icons on `Input` and `Textarea`
  - Accessible custom `Select` dropdown listbox (keyboard navigation, checkmark indicator, click-outside close) replacing native `<select>`
  - Reusable native `<dialog>` `Modal` (`sm` | `md` | `lg`) and global async `ConfirmDialog` (`confirmDialog.ask`) replacing `window.confirm`
  - Inline `Alert` (`info`, `success`, `warning`, `danger`), upgraded `Toast` with `warning` tone and Phosphor icons, `Switch`, `Badge`, and `Skeleton` components
- **Admin Form Architecture Upgrade:**
  - Dedicated create/edit routes for Artworks (`/admin/artworks/new`, `/admin/artworks/[id]`) and Lab Showcases (`/admin/lab/new`, `/admin/lab/[id]`) with clean list views and Overview deep-links
  - Modal-based creation and editing for Categories and Settings Social Links (with 22-icon Phosphor picker and compact sortable rows)
- **Artwork Detail Lightbox Zoom & Pan:**
  - Fullscreen artwork lightbox now supports `1×`–`4×` Zoom In / Out controls, percentage reset (`100%`), mouse wheel zoom, double-click zoom toggle (`1× ↔ 2.5×`), pointer drag-to-pan when zoomed, and keyboard shortcuts (`+`, `-`, `0`)

- **Admin Image Crop & Transform Modal:**
  - Interactive pre-upload cropper (`ImageCropModal.svelte`) in Artwork (multi-file queue) and Lab cover uploads (auto-bypassing animated GIF/video) with Free, Original, `1:1`, `4:5`, `3:4`, `4:3`, `16:9`, and `2:1` ratios, 90° rotation, ±45° straighten slider, horizontal/vertical flip, and live output dimension readout
- **Multi-Category Artworks & Untitled Support:**
  - New custom `MultiSelect.svelte` component + idempotent SQL migration (`supabase/migrations/20261223000001_artwork_multi_categories.sql`) allowing artworks to belong to multiple categories (filtered across all assigned tabs on Homepage and shown as multiple pills on Artwork Detail & Admin list)
  - Inline `Untitled` / `အမည်မဲ့` checkbox tick inside Artwork Title input with distinct muted-italic styling across Admin and public gallery
- **Admin Layout & List Polish:**
  - Full-width desktop/tablet admin forms, sticky underline header + mirrored rounded footer (`Studio of Artist MHK`), larger thumbnails, and multi-image / media preview modals on Artworks and Lab lists

### Planned
- Optional Products and Journal/Notes modules

## [1.0.0] - 2026-12-22

Initial public release of **Padauk Studio** — a solo dark-mode Art Gallery, Creative Lab showcase, and reusable artist studio template.

### Added
- **Frontend & Design System:** Svelte 5 + SvelteKit + TypeScript + Modern Pure CSS (`#1e1e1e` matte charcoal base, `#fab304` Padauk gold primary, `Space Grotesk` display font, `Inter` + `Noto Sans Myanmar` body fonts) and Phosphor Icons (`phosphor-svelte`)
- **Brand & Reusable Template Config:** Vector SVG & PNG logos (`logo-white`, `logo-gold`), single-file studio customization (`src/lib/config/studio.config.ts`), bilingual `EN` / `MM` i18n with bidirectional fallback, and MIT `LICENSE`
- **Public Studio Showcase:**
  - Unified sticky `StudioHeader` and frosted-glass mobile/desktop `FloatingNav`
  - Home Art Gallery (`/`) with auto-hiding `Featured` tab, category filters, and responsive 2-column mobile / 3-column desktop masonry grid (`MasonryGrid.svelte`)
  - Artwork Detail view (`/artworks/[slug]`) with multi-image thumbnail switcher, Category join, and bilingual metadata
  - Lab Showcase (`/lab`) with 4:3 cards supporting WebP images, animated GIFs, and auto-looping MP4/WebM short videos
  - Centered About page (`/about`) with live contact email and dynamic social links
- **Supabase Backend & Modular Admin CMS (`/admin`):**
  - Idempotent SQL migration (`supabase/migrations/20261222000001_initial_schema.sql`) with single-owner RLS (`studio_owners`, `is_studio_owner()`) and `studio-media` Storage bucket policies
  - Single-owner Auth guard & login (`/admin/login`)
  - Client-side WebP image compression + exact dimension extraction (`src/lib/utils/image.ts`)
  - Modular CRUD for Artworks, Categories, Lab, and Studio Settings (including a 22-icon Phosphor Social Links builder) + 1-click JSON Backup export
- **Deployment:** Cloudflare Workers configuration (`wrangler.jsonc` with `keep_vars: true`) and `@sveltejs/adapter-cloudflare`
