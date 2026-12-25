<script lang="ts">
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import Stack from 'phosphor-svelte/lib/Stack';
	import type { Artwork } from '$types/studio';
	import { i18n } from '$lib/i18n/index.svelte';
	import { galleryView } from '$lib/stores/galleryView.svelte';
	import { artworkTransition } from '$lib/stores/artworkTransition.svelte';
	import { isUntitledArtwork } from '$lib/utils/artwork';

	interface Props {
		artworks: Artwork[];
	}

	let { artworks }: Props = $props();

	let width = $state(browser ? window.innerWidth : 1280);

	$effect(() => {
		if (!browser) return;
		const onResize = () => {
			width = window.innerWidth;
		};
		window.addEventListener('resize', onResize, { passive: true });
		return () => window.removeEventListener('resize', onResize);
	});

	// Mobile: 2 cols, Small tablet: 3 cols, Large tablet & Desktop: 4 cols
	const columnCount = $derived(width >= 1024 ? 4 : width >= 768 ? 3 : 2);

	// Distribute left-to-right into shortest column using stored aspect ratio.
	// A small height tolerance keeps near-equal rows filling cleanly from left to right.
	const columns = $derived.by(() => {
		const cols: Artwork[][] = Array.from({ length: columnCount }, () => []);
		const heights = new Array<number>(columnCount).fill(0);
		const HEIGHT_TOLERANCE = 0.12;

		for (const item of artworks) {
			let shortest = 0;
			for (let i = 1; i < columnCount; i++) {
				if (heights[i] + HEIGHT_TOLERANCE < heights[shortest]) {
					shortest = i;
				}
			}
			cols[shortest].push(item);
			const cover = item.images[0];
			const ratio = cover && cover.width > 0 ? cover.height / cover.width : 1.25;
			heights[shortest] += ratio;
		}
		return cols;
	});

	function handleCardClick(e: MouseEvent, item: Artwork) {
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
		const cover = item.images[0];
		const reduced =
			browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (!cover?.url || reduced) return;

		const anchor = e.currentTarget as HTMLElement | null;
		const imgEl = anchor?.querySelector('img');
		const rect = imgEl?.getBoundingClientRect();
		if (!rect || rect.width <= 10 || rect.height <= 10) return;

		e.preventDefault();
		galleryView.setLastArtworkId(item.id);
		artworkTransition.startToDetail({
			artwork: item,
			categories: galleryView.cachedCategories,
			imageUrl: cover.url,
			alt:
				cover.alt ||
				(isUntitledArtwork(item)
					? i18n.t.gallery.untitled
					: i18n.pick(item.title_en, item.title_my)),
			fromRect: {
				left: rect.left,
				top: rect.top,
				width: rect.width,
				height: rect.height
			}
		});
		goto(`/artworks/${item.slug}`);
	}
</script>

<div class="masonry" style:--cols={columnCount}>
	{#each columns as col, colIdx (colIdx)}
		<div class="masonry__col">
			{#each col as item (item.id)}
				<a
					href="/artworks/{item.slug}"
					class="art-card"
					aria-label={isUntitledArtwork(item)
						? i18n.t.gallery.untitled
						: i18n.pick(item.title_en, item.title_my)}
					onclick={(e) => handleCardClick(e, item)}
				>
					<div
						class="art-card__media"
						style:aspect-ratio={item.images[0] && item.images[0].width > 0
							? `${item.images[0].width} / ${item.images[0].height}`
							: '4 / 5'}
					>
						{#if item.images[0]}
							<img
								src={item.images[0].url}
								alt={item.images[0].alt ||
									(isUntitledArtwork(item)
										? i18n.t.gallery.untitled
										: i18n.pick(item.title_en, item.title_my))}
								loading="lazy"
								decoding="async"
							/>
						{/if}
						{#if item.images.length > 1}
							<span class="art-card__badge" aria-label="{item.images.length} images">
								<Stack size={15} weight="bold" />
							</span>
						{/if}
						<span
							class={['art-card__caption', isUntitledArtwork(item) && 'art-card__caption--untitled']}
							aria-hidden="true"
						>
							{isUntitledArtwork(item)
								? i18n.t.gallery.untitled
								: i18n.pick(item.title_en, item.title_my)}
						</span>
					</div>
				</a>
			{/each}
		</div>
	{/each}
</div>

<style>
	.masonry {
		display: grid;
		grid-template-columns: repeat(var(--cols), minmax(0, 1fr));
		gap: var(--grid-gap-mobile);
		align-items: start;
	}

	@media (min-width: 1024px) {
		.masonry {
			gap: var(--grid-gap-desktop);
		}
	}

	.masonry__col {
		display: flex;
		flex-direction: column;
		gap: var(--grid-gap-mobile);
		min-width: 0;
	}

	@media (min-width: 1024px) {
		.masonry__col {
			gap: var(--grid-gap-desktop);
		}
	}

	.art-card {
		display: block;
		border-radius: var(--radius-sm);
		overflow: hidden;
		background-color: var(--bg-surface);
		transition: transform var(--duration-base) var(--ease-out);

		&:focus-visible .art-card__caption {
			opacity: 1;
		}
	}

	@media (hover: hover) {
		.art-card:hover {
			transform: translateY(-2px);
		}

		.art-card:hover img {
			transform: scale(1.02);
		}

		.art-card:hover .art-card__caption {
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.art-card:hover,
		.art-card:hover img {
			transform: none;
		}
	}

	.art-card__media {
		position: relative;
		width: 100%;
		overflow: hidden;
		background-color: var(--bg-surface);
	}

	.art-card__media img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform var(--duration-slow) var(--ease-out);
	}

	.art-card__caption {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		padding: 1.5rem 0.7rem 0.55rem;
		background: linear-gradient(to top, rgba(14, 14, 14, 0.88), rgba(14, 14, 14, 0));
		color: var(--text-primary);
		font-size: var(--text-xs);
		font-weight: 500;
		line-height: 1.35;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
		opacity: 0;
		pointer-events: none;
		transition: opacity var(--duration-fast) var(--ease-out);
	}

	.art-card__caption--untitled {
		font-style: italic;
		font-weight: 400;
		color: rgba(255, 255, 255, 0.62);
		letter-spacing: 0.02em;
	}

	.art-card__badge {
		position: absolute;
		top: 0.55rem;
		right: 0.55rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 26px;
		height: 26px;
		border-radius: var(--radius-xs);
		background-color: rgba(18, 18, 18, 0.72);
		backdrop-filter: blur(8px);
		color: #ffffff;
	}
</style>
