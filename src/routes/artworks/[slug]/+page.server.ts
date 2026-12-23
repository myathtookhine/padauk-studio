import { env } from '$env/dynamic/public';
import { studioConfig } from '$lib/config/studio.config';
import { isUntitledArtwork } from '$lib/utils/artwork';
import type { ArtworkImage } from '$types/studio';
import type { PageServerLoad } from './$types';

export interface RouteSeoMeta {
	title: string;
	description: string;
	image?: string;
	imageWidth?: number;
	imageHeight?: number;
	imageAlt?: string;
	type?: 'website' | 'article';
}

interface ArtworkSeoRow {
	title_en: string;
	title_my: string;
	description_en: string;
	description_my: string;
	medium_en: string;
	dimensions: string;
	year: number | null;
	images: ArtworkImage[];
}

export const load: PageServerLoad = async ({ params, fetch, isDataRequest }) => {
	// Open Graph SEO metadata is only needed for initial SSR / social crawlers.
	// Skip the server round-trip on client-side navigation so transitions are instant.
	if (isDataRequest) {
		return { seo: null as RouteSeoMeta | null };
	}

	const url = env.PUBLIC_SUPABASE_URL;
	const key = env.PUBLIC_SUPABASE_ANON_KEY;
	const slug = params.slug;

	if (!url || !key || !slug) {
		return { seo: null as RouteSeoMeta | null };
	}

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), 2500);

	try {
		const endpoint = new URL(`${url.replace(/\/+$/, '')}/rest/v1/artworks`);
		endpoint.searchParams.set(
			'select',
			'title_en,title_my,description_en,description_my,medium_en,dimensions,year,images'
		);
		endpoint.searchParams.set('slug', `eq.${slug}`);
		endpoint.searchParams.set('status', 'eq.published');
		endpoint.searchParams.set('limit', '1');

		const res = await fetch(endpoint.toString(), {
			headers: {
				apikey: key,
				Authorization: `Bearer ${key}`,
				Accept: 'application/json'
			},
			signal: controller.signal
		});

		if (!res.ok) return { seo: null as RouteSeoMeta | null };
		const rows = (await res.json()) as ArtworkSeoRow[];
		const art = rows?.[0];
		if (!art) return { seo: null as RouteSeoMeta | null };

		const title = isUntitledArtwork(art) ? 'Untitled' : art.title_en.trim();
		const metaBits = [art.medium_en?.trim(), art.dimensions?.trim(), art.year ? String(art.year) : '']
			.filter(Boolean)
			.join(' · ');
		const story = (art.description_en || art.description_my || '').replace(/\s+/g, ' ').trim();
		const rawDescription =
			story ||
			(metaBits
				? `${title} (${metaBits}) — Original artwork from ${studioConfig.name}.`
				: `${title} — Original artwork from ${studioConfig.name}, Studio of Artist MHK.`);
		const description =
			rawDescription.length > 180 ? `${rawDescription.slice(0, 177).trimEnd()}...` : rawDescription;

		const cover = art.images?.[0];
		const seo: RouteSeoMeta = {
			title: `${title} — ${studioConfig.name}`,
			description,
			image: cover?.url || undefined,
			imageWidth: cover?.width || undefined,
			imageHeight: cover?.height || undefined,
			imageAlt: `${title} — ${studioConfig.name}`,
			type: 'article'
		};

		return { seo };
	} catch {
		return { seo: null as RouteSeoMeta | null };
	} finally {
		clearTimeout(timer);
	}
};
