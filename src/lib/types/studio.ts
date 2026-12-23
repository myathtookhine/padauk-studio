export type Locale = 'en' | 'my';

export interface ArtworkImage {
	url: string;
	width: number;
	height: number;
	alt?: string;
}

export interface Category {
	id: string;
	slug: string;
	name_en: string;
	name_my: string;
	sort_order: number;
	created_at?: string;
}

export interface Artwork {
	id: string;
	slug: string;
	category_id: string | null;
	category_ids?: string[];
	title_en: string;
	title_my: string;
	description_en: string;
	description_my: string;
	medium_en: string;
	medium_my: string;
	dimensions: string;
	year: number | null;
	images: ArtworkImage[];
	featured: boolean;
	status: 'published' | 'draft';
	sort_order: number;
	created_at?: string;
	updated_at?: string;
}

export interface LabItem {
	id: string;
	slug: string;
	title_en: string;
	title_my: string;
	summary_en: string;
	summary_my: string;
	cover_url: string;
	live_url: string;
	repo_url?: string;
	tags: string[];
	status: 'live' | 'experiment' | 'archived';
	featured: boolean;
	sort_order: number;
	created_at?: string;
}

export interface SocialLink {
	id?: string;
	icon: string;
	label: string;
	handle?: string;
	url: string;
	platform?: string;
}

export interface StudioSettings {
	id: string;
	studio_name: string;
	tagline_en: string;
	tagline_my: string;
	about_en: string;
	about_my: string;
	email: string;
	socials: SocialLink[];
	enable_products: boolean;
	updated_at?: string;
}
