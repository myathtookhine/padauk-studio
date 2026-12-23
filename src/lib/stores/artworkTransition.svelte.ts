import type { Artwork, Category } from '$types/studio';

export interface FlyerRect {
	left: number;
	top: number;
	width: number;
	height: number;
}

export interface FlyerState {
	direction: 'to-detail' | 'to-hall';
	artworkId: string;
	slug: string;
	imageUrl: string;
	alt: string;
	fromRect: FlyerRect;
	toRect: FlyerRect | null;
	artworkSnapshot: Artwork | null;
	categoriesSnapshot: Category[];
	phase: 'waiting-target' | 'flying' | 'settling';
}

class ArtworkTransitionStore {
	active = $state<FlyerState | null>(null);
	hideDetailImage = $state(false);
	revealDetailMeta = $state(true);

	private safetyTimer: ReturnType<typeof setTimeout> | null = null;

	private clearTimer() {
		if (this.safetyTimer) {
			clearTimeout(this.safetyTimer);
			this.safetyTimer = null;
		}
	}

	/** Called from 3D Hall when clicking a focused painting to open `/artworks/[slug]`. */
	startToDetail(params: {
		artwork: Artwork;
		categories?: Category[];
		imageUrl: string;
		alt: string;
		fromRect: FlyerRect;
	}) {
		this.clearTimer();
		this.hideDetailImage = true;
		this.revealDetailMeta = false;
		this.active = {
			direction: 'to-detail',
			artworkId: params.artwork.id,
			slug: params.artwork.slug,
			imageUrl: params.imageUrl,
			alt: params.alt,
			fromRect: params.fromRect,
			toRect: null,
			artworkSnapshot: params.artwork,
			categoriesSnapshot: params.categories ?? [],
			phase: 'waiting-target'
		};

		// Failsafe so UI can never stay hidden if navigation is cancelled
		this.safetyTimer = setTimeout(() => {
			this.reset();
		}, 1800);
	}

	/** Called from `/artworks/[slug]` Back button when returning to 3D Hall. */
	startToHall(params: {
		artworkId: string;
		slug: string;
		imageUrl: string;
		alt: string;
		fromRect: FlyerRect;
	}) {
		this.clearTimer();
		this.hideDetailImage = false;
		this.revealDetailMeta = true;
		this.active = {
			direction: 'to-hall',
			artworkId: params.artworkId,
			slug: params.slug,
			imageUrl: params.imageUrl,
			alt: params.alt,
			fromRect: params.fromRect,
			toRect: null,
			artworkSnapshot: null,
			categoriesSnapshot: [],
			phase: 'waiting-target'
		};

		this.safetyTimer = setTimeout(() => {
			this.reset();
		}, 1800);
	}

	/** Provides the destination viewport rectangle so the flyer animates smoothly into place. */
	landAt(toRect: FlyerRect) {
		if (!this.active || this.active.phase !== 'waiting-target') return;
		this.active = {
			...this.active,
			toRect,
			phase: 'flying'
		};
	}

	/** Marks the flyer flight finished so the real destination image takes over seamlessly. */
	completeFlight() {
		this.clearTimer();
		this.hideDetailImage = false;
		this.revealDetailMeta = true;
		if (!this.active) return;
		this.active = {
			...this.active,
			phase: 'settling'
		};
		this.safetyTimer = setTimeout(() => {
			this.active = null;
		}, 180);
	}

	reset() {
		this.clearTimer();
		this.active = null;
		this.hideDetailImage = false;
		this.revealDetailMeta = true;
	}
}

export const artworkTransition = new ArtworkTransitionStore();
