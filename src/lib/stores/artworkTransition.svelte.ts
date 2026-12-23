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
	phase: 'covering' | 'waiting-target' | 'flying' | 'handing-off';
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
			phase: 'covering'
		};

		// Failsafe so UI can never stay stuck
		this.safetyTimer = setTimeout(() => {
			this.reset();
		}, 2200);
	}

	/** Called once the cover veil has smoothly faded in and navigation starts. */
	markWaitingTarget() {
		if (!this.active || this.active.phase !== 'covering') return;
		this.active = {
			...this.active,
			phase: 'waiting-target'
		};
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
		this.hideDetailImage = true;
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
			phase: 'covering'
		};

		this.safetyTimer = setTimeout(() => {
			this.reset();
		}, 2200);
	}

	/** Provides the destination viewport rectangle so the flyer animates smoothly into place. */
	landAt(toRect: FlyerRect) {
		if (
			!this.active ||
			(this.active.phase !== 'waiting-target' && this.active.phase !== 'covering')
		) {
			return;
		}
		this.active = {
			...this.active,
			toRect,
			phase: 'flying'
		};
	}

	/**
	 * Seamless zero-blink handoff:
	 * 1) Reveal the real underlying image instantly (opacity 1, no fade) while flyer is still on top.
	 * 2) Two animation frames later (after paint), remove the flyer cleanly.
	 */
	completeFlight() {
		this.clearTimer();
		this.hideDetailImage = false;
		this.revealDetailMeta = true;
		if (!this.active) return;

		this.active = {
			...this.active,
			phase: 'handing-off'
		};

		if (typeof requestAnimationFrame === 'function') {
			requestAnimationFrame(() => {
				requestAnimationFrame(() => {
					this.active = null;
				});
			});
		} else {
			this.active = null;
		}
	}

	reset() {
		this.clearTimer();
		this.active = null;
		this.hideDetailImage = false;
		this.revealDetailMeta = true;
	}
}

export const artworkTransition = new ArtworkTransitionStore();
