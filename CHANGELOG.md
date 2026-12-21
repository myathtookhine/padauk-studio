# Changelog

All notable changes to **Padauk Studio** will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Reusable artist template configuration (`src/lib/config/studio.config.ts`) for studio name, locale defaults, and feature toggles (`lab`, `products`, `bilingual`)
- MIT `LICENSE` and template customization guide in `README.md`

### Planned
- Supabase SQL schema, RLS policies, and Storage bucket setup (Phase 2)
- Single-owner Admin authentication and CRUD for Artworks, Categories, Lab, and Settings
- Client-side image cropping, WebP compression, and automatic dimension extraction
- Public Artwork detail view (`/artworks/[slug]`) and live Supabase hydration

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
