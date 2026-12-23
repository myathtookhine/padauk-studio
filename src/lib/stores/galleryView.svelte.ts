import { browser } from '$app/environment';

export type GalleryViewMode = 'hall' | 'grid';

const STORAGE_KEY = 'padauk_gallery_view_v1';
const LAST_ARTWORK_KEY = 'padauk_hall_last_artwork_v1';

class GalleryViewStore {
	mode = $state<GalleryViewMode>('hall');
	lastArtworkId = $state<string | null>(null);

	constructor() {
		if (browser) {
			try {
				const saved = sessionStorage.getItem(STORAGE_KEY);
				if (saved === 'hall' || saved === 'grid') {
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
}

export const galleryView = new GalleryViewStore();
