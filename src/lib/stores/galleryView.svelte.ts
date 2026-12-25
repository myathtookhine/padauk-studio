import { browser } from '$app/environment';
import type { Artwork, Category } from '$types/studio';

export type GalleryViewMode = 'studio' | 'hall' | 'grid';

const STORAGE_KEY = 'padauk_gallery_view_v3';
const LAST_ARTWORK_KEY = 'padauk_hall_last_artwork_v1';

class GalleryViewStore {
	mode = $state<GalleryViewMode>('hall');
	welcomeShown = $state(false);
	hallTourShown = $state(false);
	studioTourShown = $state(false);
	lastArtworkId = $state<string | null>(null);
	cachedArtworks = $state<Artwork[]>([]);
	cachedCategories = $state<Category[]>([]);
	hasCache = $state(false);

	constructor() {
		if (browser) {
			try {
				const saved = sessionStorage.getItem(STORAGE_KEY);
				if (saved === 'studio' || saved === 'hall' || saved === 'grid') {
					this.mode = saved;
				}
				const lastArt = sessionStorage.getItem(LAST_ARTWORK_KEY);
				if (lastArt) {
					this.lastArtworkId = lastArt;
				}
			} catch {
				// Ignore storage errors
			}
		}
	}

	setMode(next: GalleryViewMode) {
		this.mode = next;
		if (browser) {
			try {
				sessionStorage.setItem(STORAGE_KEY, next);
			} catch {
				// Ignore storage errors
			}
		}
	}

	setLastArtworkId(id: string | null) {
		this.lastArtworkId = id;
		if (browser) {
			try {
				if (id) {
					sessionStorage.setItem(LAST_ARTWORK_KEY, id);
				} else {
					sessionStorage.removeItem(LAST_ARTWORK_KEY);
				}
			} catch {
				// Ignore storage errors
			}
		}
	}

	markWelcomeShown() {
		this.welcomeShown = true;
	}

	markHallTourShown() {
		this.hallTourShown = true;
	}

	markStudioTourShown() {
		this.studioTourShown = true;
	}

	setCache(artworks: Artwork[], categories: Category[]) {
		this.cachedArtworks = artworks;
		this.cachedCategories = categories;
		this.hasCache = true;
	}
}

export const galleryView = new GalleryViewStore();
