<script lang="ts">
	import { page } from '$app/state';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import Images from 'phosphor-svelte/lib/Images';
	import Button from '$components/ui/Button.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { getSupabase } from '$lib/supabase';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import type { Artwork } from '$types/studio';

	const slug = $derived(page.params.slug);
	let artwork = $state<Artwork | null>(null);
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
			.select('*')
			.eq('slug', currentSlug)
			.maybeSingle();

		artwork = (data as Artwork) ?? null;
		loading = false;
	}

	const activeImage = $derived(artwork?.images[activeIndex] ?? null);
</script>

<svelte:head>
	<title>{artwork ? `${i18n.pick(artwork.title_en, artwork.title_my)} — ` : ''}{studioConfig.name}</title>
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
						<img
							src={activeImage.url}
							alt={activeImage.alt || i18n.pick(artwork.title_en, artwork.title_my)}
						/>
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
				<h1>{i18n.pick(artwork.title_en, artwork.title_my)}</h1>

				<dl class="meta-list">
					{#if artwork.medium_en || artwork.medium_my}
						<div>
							<dt>Medium</dt>
							<dd>{i18n.pick(artwork.medium_en, artwork.medium_my)}</dd>
						</div>
					{/if}
					{#if artwork.dimensions}
						<div>
							<dt>Dimensions</dt>
							<dd>{artwork.dimensions}</dd>
						</div>
					{/if}
					{#if artwork.year}
						<div>
							<dt>Year</dt>
							<dd>{artwork.year}</dd>
						</div>
					{/if}
				</dl>

				{#if artwork.description_en || artwork.description_my}
					<p class="detail-story">{i18n.pick(artwork.description_en, artwork.description_my)}</p>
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
		max-width: 1240px;
		margin: 0 auto;
		padding: 1.25rem 1.25rem 3rem;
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
			grid-template-columns: minmax(0, 1.55fr) minmax(280px, 0.85fr);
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
		gap: 1.25rem;
	}

	.detail-info h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
	}

	.meta-list {
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
		padding: 1rem 1.15rem;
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
	}

	.meta-list dd {
		color: var(--text-primary);
		text-align: right;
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
