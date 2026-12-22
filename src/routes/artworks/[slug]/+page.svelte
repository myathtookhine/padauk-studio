<script lang="ts">
	import { page } from '$app/state';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import ArrowRight from 'phosphor-svelte/lib/ArrowRight';
	import ArrowsOutSimple from 'phosphor-svelte/lib/ArrowsOutSimple';
	import CaretLeft from 'phosphor-svelte/lib/CaretLeft';
	import CaretRight from 'phosphor-svelte/lib/CaretRight';
	import Images from 'phosphor-svelte/lib/Images';
	import X from 'phosphor-svelte/lib/X';
	import Button from '$components/ui/Button.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { getSupabase } from '$lib/supabase';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import type { Artwork, Category } from '$types/studio';

	type ArtworkWithCategory = Artwork & {
		category?: Pick<Category, 'id' | 'slug' | 'name_en' | 'name_my'> | null;
	};

	type NeighbourArtwork = Pick<Artwork, 'slug' | 'title_en' | 'title_my'>;

	const slug = $derived(page.params.slug);
	let artwork = $state<ArtworkWithCategory | null>(null);
	let prevArtwork = $state<NeighbourArtwork | null>(null);
	let nextArtwork = $state<NeighbourArtwork | null>(null);
	let activeIndex = $state(0);
	let loading = $state(true);

	let dialogEl = $state<HTMLDialogElement | null>(null);
	let imageBtnEl = $state<HTMLButtonElement | null>(null);

	$effect(() => {
		loadArtwork(slug);
	});

	async function loadArtwork(currentSlug: string | undefined) {
		if (!currentSlug) {
			loading = false;
			return;
		}
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}

		loading = true;
		activeIndex = 0;
		prevArtwork = null;
		nextArtwork = null;

		const [artRes, listRes] = await Promise.all([
			supabase
				.from('artworks')
				.select('*, category:categories(id, slug, name_en, name_my)')
				.eq('slug', currentSlug)
				.maybeSingle(),
			supabase
				.from('artworks')
				.select('slug, title_en, title_my')
				.eq('status', 'published')
				.order('sort_order', { ascending: true })
				.order('created_at', { ascending: false })
		]);

		artwork = (artRes.data as ArtworkWithCategory) ?? null;

		if (!listRes.error && listRes.data) {
			const list = listRes.data as NeighbourArtwork[];
			const idx = list.findIndex((item) => item.slug === currentSlug);
			if (idx >= 0) {
				prevArtwork = idx > 0 ? list[idx - 1] : null;
				nextArtwork = idx < list.length - 1 ? list[idx + 1] : null;
			}
		}

		loading = false;
	}

	function openLightbox() {
		dialogEl?.showModal();
	}

	function closeLightbox() {
		dialogEl?.close();
	}

	function handleDialogClose() {
		imageBtnEl?.focus();
	}

	function prevImage() {
		if (!artwork || artwork.images.length <= 1) return;
		activeIndex = (activeIndex - 1 + artwork.images.length) % artwork.images.length;
	}

	function nextImage() {
		if (!artwork || artwork.images.length <= 1) return;
		activeIndex = (activeIndex + 1) % artwork.images.length;
	}

	function handleDialogKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			prevImage();
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			nextImage();
		}
	}

	const activeImage = $derived(artwork?.images[activeIndex] ?? null);
	const displayTitle = $derived(artwork ? i18n.pick(artwork.title_en, artwork.title_my) : '');
	const displayCategory = $derived(
		artwork?.category ? i18n.pick(artwork.category.name_en, artwork.category.name_my) : ''
	);
	const displayMedium = $derived(artwork ? i18n.pick(artwork.medium_en, artwork.medium_my) : '');
	const displayStory = $derived(artwork ? i18n.pick(artwork.description_en, artwork.description_my) : '');
	const hasMeta = $derived(Boolean(displayCategory || displayMedium || artwork?.dimensions || artwork?.year));
</script>

<svelte:head>
	<title>{displayTitle ? `${displayTitle} — ` : ''}{studioConfig.name}</title>
</svelte:head>

<div class="detail-page">
	<div class="detail-topbar">
		<Button href="/" variant="icon" size="md" ariaLabel="Back to gallery">
			<ArrowLeft size={18} weight="bold" />
		</Button>
	</div>

	{#if loading}
		<div class="detail-skeleton"></div>
	{:else if artwork}
		<div class="detail-layout">
			<div class="detail-media">
				{#if activeImage}
					<div class="detail-frame">
						<button
							type="button"
							class="image-trigger"
							bind:this={imageBtnEl}
							aria-label={i18n.t.gallery.viewFullscreen}
							onclick={openLightbox}
						>
							<img src={activeImage.url} alt={activeImage.alt || displayTitle} />
							<span class="image-trigger__icon" aria-hidden="true">
								<ArrowsOutSimple size={16} weight="bold" />
							</span>
						</button>
					</div>
				{/if}

				{#if artwork.images.length > 1}
					<div class="thumb-strip">
						{#each artwork.images as img, idx (img.url)}
							<button
								type="button"
								class={['thumb-btn', idx === activeIndex && 'thumb-btn--active']}
								onclick={() => (activeIndex = idx)}
								aria-label="View image {idx + 1}"
							>
								<img src={img.url} alt="" />
							</button>
						{/each}
					</div>
				{/if}
			</div>

			<aside class="detail-info">
				<div class="detail-head">
					{#if displayCategory}
						<span class="detail-category">{displayCategory}</span>
					{/if}
					<h1>{displayTitle}</h1>
				</div>

				{#if hasMeta}
					<dl class="meta-list">
						{#if displayCategory}
							<div>
								<dt>{i18n.t.gallery.category}</dt>
								<dd>{displayCategory}</dd>
							</div>
						{/if}
						{#if displayMedium}
							<div>
								<dt>{i18n.t.gallery.medium}</dt>
								<dd>{displayMedium}</dd>
							</div>
						{/if}
						{#if artwork.dimensions}
							<div>
								<dt>{i18n.t.gallery.dimensions}</dt>
								<dd>{artwork.dimensions}</dd>
							</div>
						{/if}
						{#if artwork.year}
							<div>
								<dt>{i18n.t.gallery.year}</dt>
								<dd>{artwork.year}</dd>
							</div>
						{/if}
					</dl>
				{/if}

				{#if displayStory}
					<section class="detail-story-wrap">
						<h2>{i18n.t.gallery.story}</h2>
						<p class="detail-story">{displayStory}</p>
					</section>
				{/if}

				{#if prevArtwork || nextArtwork}
					<nav class="neighbours" aria-label="Adjacent artworks">
						{#if prevArtwork}
							<a href="/artworks/{prevArtwork.slug}" class="neighbour neighbour--prev">
								<ArrowLeft size={16} weight="bold" />
								<span class="neighbour__text">
									<span class="neighbour__label">{i18n.t.gallery.previous}</span>
									<span class="neighbour__title">
										{i18n.pick(prevArtwork.title_en, prevArtwork.title_my)}
									</span>
								</span>
							</a>
						{/if}

						{#if nextArtwork}
							<a href="/artworks/{nextArtwork.slug}" class="neighbour neighbour--next">
								<span class="neighbour__text">
									<span class="neighbour__label">
										{i18n.t.gallery.next}: {i18n.pick(nextArtwork.title_en, nextArtwork.title_my)}
									</span>
								</span>
								<ArrowRight size={16} weight="bold" />
							</a>
						{/if}
					</nav>
				{/if}
			</aside>
		</div>

		<dialog
			class="lightbox"
			bind:this={dialogEl}
			onclose={handleDialogClose}
			onkeydown={handleDialogKeydown}
			aria-label={displayTitle}
		>
			<div class="lightbox__stage">
				<button
					type="button"
					class="lightbox__close"
					aria-label={i18n.t.gallery.closeFullscreen}
					onclick={closeLightbox}
				>
					<X size={20} weight="bold" />
				</button>

				{#if artwork.images.length > 1}
					<button
						type="button"
						class="lightbox__nav lightbox__nav--prev"
						aria-label={i18n.t.gallery.previousImage}
						onclick={prevImage}
					>
						<CaretLeft size={22} weight="bold" />
					</button>
				{/if}

				{#if activeImage}
					<img
						class="lightbox__img"
						src={activeImage.url}
						alt={activeImage.alt || displayTitle}
					/>
				{/if}

				{#if artwork.images.length > 1}
					<button
						type="button"
						class="lightbox__nav lightbox__nav--next"
						aria-label={i18n.t.gallery.nextImage}
						onclick={nextImage}
					>
						<CaretRight size={22} weight="bold" />
					</button>
				{/if}
			</div>
		</dialog>
	{:else}
		<div class="detail-empty">
			<EmptyState title="Artwork not found" subtitle="This piece may have been moved or unpublished.">
				{#snippet icon()}
					<Images size={26} weight="duotone" />
				{/snippet}
				{#snippet action()}
					<Button href="/" variant="primary">Back to Gallery</Button>
				{/snippet}
			</EmptyState>
		</div>
	{/if}
</div>

<style>
	.detail-page {
		max-width: var(--container-max);
		margin: 0 auto;
		padding: 1.25rem 1rem 3rem;
	}

	@media (min-width: 1024px) {
		.detail-page {
			padding: 1.5rem 1.75rem 3.5rem;
		}
	}

	.detail-topbar {
		margin-bottom: 1.25rem;
	}

	.detail-layout {
		display: grid;
		grid-template-columns: 1fr;
		gap: 2rem;
		align-items: start;
	}

	@media (min-width: 960px) {
		.detail-layout {
			grid-template-columns: minmax(0, 1.55fr) minmax(300px, 0.85fr);
			gap: 2.75rem;
		}
	}

	.detail-media {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}

	.detail-frame {
		border-radius: var(--radius-md);
		overflow: hidden;
		background-color: var(--bg-surface);
	}

	.image-trigger {
		position: relative;
		display: block;
		width: 100%;
		padding: 0;
		cursor: zoom-in;
	}

	.image-trigger img {
		width: 100%;
		height: auto;
		max-height: 78dvh;
		object-fit: contain;
		margin: 0 auto;
	}

	.image-trigger__icon {
		position: absolute;
		right: 0.65rem;
		bottom: 0.65rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 34px;
		height: 34px;
		border-radius: var(--radius-pill);
		background-color: rgba(18, 18, 18, 0.72);
		backdrop-filter: blur(8px);
		color: #ffffff;
	}

	.thumb-strip {
		display: flex;
		gap: 0.6rem;
		overflow-x: auto;
		padding-bottom: 0.25rem;
	}

	.thumb-btn {
		width: 64px;
		height: 64px;
		border-radius: var(--radius-xs);
		overflow: hidden;
		border: 2px solid transparent;
		background-color: var(--bg-surface);
		flex-shrink: 0;
		opacity: 0.65;
		transition:
			opacity var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);

		&:hover {
			opacity: 1;
		}
	}

	.thumb-btn--active {
		opacity: 1;
		border-color: var(--color-primary);
	}

	.thumb-btn img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.detail-info {
		display: flex;
		flex-direction: column;
		gap: 1.35rem;
	}

	.detail-head {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.5rem;
	}

	.detail-category {
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		padding: 0.22rem 0.65rem;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary-soft);
		color: var(--color-primary);
	}

	.detail-info h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
	}

	.meta-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 1.1rem 1.2rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
	}

	.meta-list > div {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		font-size: var(--text-sm);
	}

	.meta-list dt {
		color: var(--text-muted);
		flex-shrink: 0;
	}

	.meta-list dd {
		color: var(--text-primary);
		text-align: right;
	}

	.detail-story-wrap {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.detail-story-wrap h2 {
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--text-muted);
	}

	.detail-story {
		color: var(--text-secondary);
		line-height: 1.75;
		white-space: pre-line;
	}

	.neighbours {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border-subtle);
	}

	.neighbour {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 44px;
		padding: 0.5rem 0.9rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		font-size: var(--text-sm);
		color: var(--text-secondary);
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
			border-color: var(--border-strong);
		}
	}

	.neighbour--next {
		margin-left: auto;
	}

	.neighbour__text {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}

	.neighbour__label {
		font-weight: 500;
		color: var(--text-primary);
	}

	.neighbour__title {
		color: var(--text-muted);
	}

	.lightbox {
		width: 100vw;
		height: 100dvh;
		max-width: 100vw;
		max-height: 100dvh;
		margin: 0;
		padding: 0;
		border: none;
		background-color: #0b0b0b;
		color: var(--text-primary);
	}

	.lightbox::backdrop {
		background-color: rgba(8, 8, 8, 0.95);
	}

	.lightbox__stage {
		position: relative;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 3.5rem 1rem 1.5rem;
	}

	.lightbox__img {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
	}

	.lightbox__close {
		position: fixed;
		top: 0.85rem;
		right: 0.85rem;
		z-index: 2;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-pill);
		background-color: rgba(38, 38, 38, 0.9);
		border: 1px solid var(--border-default);
		color: var(--text-primary);
		display: inline-flex;
		align-items: center;
		justify-content: center;

		&:hover {
			background-color: var(--bg-elevated);
		}
	}

	.lightbox__nav {
		position: fixed;
		top: 50%;
		transform: translateY(-50%);
		z-index: 2;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-pill);
		background-color: rgba(38, 38, 38, 0.88);
		border: 1px solid var(--border-default);
		color: var(--text-primary);
		display: inline-flex;
		align-items: center;
		justify-content: center;

		&:hover {
			background-color: var(--bg-elevated);
		}
	}

	.lightbox__nav--prev {
		left: 0.85rem;
	}

	.lightbox__nav--next {
		right: 0.85rem;
	}

	.detail-skeleton {
		height: 60dvh;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
	}

	.detail-empty {
		max-width: 440px;
		margin: 3rem auto 0;
	}
</style>
