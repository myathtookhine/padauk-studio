<script lang="ts">
	import { page } from '$app/state';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import Images from 'phosphor-svelte/lib/Images';
	import Button from '$components/ui/Button.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { getSupabase } from '$lib/supabase';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import type { Artwork, Category } from '$types/studio';

	type ArtworkWithCategory = Artwork & {
		category?: Pick<Category, 'id' | 'slug' | 'name_en' | 'name_my'> | null;
	};

	const slug = $derived(page.params.slug);
	let artwork = $state<ArtworkWithCategory | null>(null);
	let activeIndex = $state(0);
	let loading = $state(true);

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
		const { data } = await supabase
			.from('artworks')
			.select('*, category:categories(id, slug, name_en, name_my)')
			.eq('slug', currentSlug)
			.maybeSingle();

		artwork = (data as ArtworkWithCategory) ?? null;
		loading = false;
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
						<img src={activeImage.url} alt={activeImage.alt || displayTitle} />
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
			</aside>
		</div>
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
		padding: 1.25rem 1rem 5rem;
	}

	@media (min-width: 1024px) {
		.detail-page {
			padding: 1.5rem 1.75rem 5rem;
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

	.detail-frame img {
		width: 100%;
		height: auto;
		max-height: 78dvh;
		object-fit: contain;
		margin: 0 auto;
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
