# Padauk Studio

Solo Art Studio & Creative Lab — a dark-mode Art Gallery and online projects showcase built with **Svelte 5**, **SvelteKit**, **TypeScript**, **Modern Pure CSS**, and **Supabase**.

## Stack

- **Framework:** Svelte 5 + SvelteKit (TypeScript)
- **Styling:** Modern Pure CSS (`tokens.css` design tokens + Svelte scoped styles)
- **Icons:** Phosphor Icons (`phosphor-svelte`)
- **Backend / Auth / Storage:** Supabase Cloud (PostgreSQL + RLS + Storage)
- **Hosting:** Cloudflare Pages (`@sveltejs/adapter-cloudflare`)
- **Languages:** Bilingual (`EN` / `MM`)

## Local Development

```bash
npm install
cp .env.example .env
npm run dev
```

## Checks & Build

```bash
npm run check
npm run build
```

## Versioning & Changelog

This project follows [Semantic Versioning](https://semver.org/) and maintains release notes in [CHANGELOG.md](./CHANGELOG.md).
Each milestone is committed cleanly and tagged (e.g. `v0.1.0`, `v0.2.0`, `v1.0.0`).
