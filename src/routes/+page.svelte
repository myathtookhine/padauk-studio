<script lang="ts">
	import Images from 'phosphor-svelte/lib/Images';
	import MasonryGrid from '$components/MasonryGrid.svelte';
	import Tabs from '$components/ui/Tabs.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import Button from '$components/ui/Button.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { getSupabase, isSupabaseConfigured } from '$lib/supabase';
	import { network } from '$lib/stores/network.svelte';
	import { getArtworkCategoryIds } from '$lib/utils/artwork';
	import { trackCategoryClick } from '$lib/utils/analytics';
	import type { Artwork, Category } from '$types/studio';

	let activeCategory = $state('all');
	let artworks = $state<Artwork[]>([]);
	let categories = $state<Category[]>([]);
	let loading = $state(isSupabaseConfigured());

	$effect(() => {
		void network.reconnectCount;
		loadGallery();
	});

	async function loadGallery() {
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}

		loading = true;
		try {
			const [artRes, catRes] = await Promise.all([
				supabase
					.from('artworks')
					.select('*')
					.eq('status', 'published')
					.order('sort_order', { ascending: true })
					.order('created_at', { ascending: false }),
				supabase.from('categories').select('*').order('sort_order', { ascending: true })
			]);

			artworks = (artRes.data as Artwork[]) ?? [];
			categories = (catRes.data as Category[]) ?? [];
			activeCategory = artworks.some((a) => a.featured) ? 'featured' : 'all';
		} finally {
			loading = false;
		}
	}

	const hasFeatured = $derived(artworks.some((a) => a.featured));

	const categoryTabs = $derived([
		...(hasFeatured ? [{ id: 'featured', label: i18n.t.gallery.featured }] : []),
		{ id: 'all', label: i18n.t.gallery.all },
		...categories.map((c) => ({ id: c.id, label: i18n.pick(c.name_en, c.name_my) }))
	]);

	const filteredArtworks = $derived.by(() => {
		if (activeCategory === 'all') return artworks;
		if (activeCategory === 'featured') return artworks.filter((a) => a.featured);
		return artworks.filter((a) => getArtworkCategoryIds(a).includes(activeCategory));
	});

	function handleCategoryChange(id: string) {
		if (id !== 'all' && id !== 'featured') {
			trackCategoryClick(id);
		}
	}
</script>

<svelte:head>
	<title>{studioConfig.name}</title>
</svelte:head>

<div class="category-bar">
	<div class="category-bar__inner">
		<Tabs
			items={categoryTabs}
			bind:active={activeCategory}
			variant="minimal"
			onchange={handleCategoryChange}
		/>
	</div>
</div>

<main class="gallery-wrap">
	{#if loading}
		<div class="skeleton-grid">
			{#each Array(10) as _, idx (idx)}
				<div class="skeleton-card" style:aspect-ratio={idx % 3 === 0 ? '3 / 4' : idx % 2 === 0 ? '1 / 1' : '4 / 5'}></div>
			{/each}
		</div>
	{:else if filteredArtworks.length > 0}
		<MasonryGrid artworks={filteredArtworks} />
	{:else}
		<div class="gallery-empty">
			<EmptyState title={i18n.t.gallery.emptyTitle} subtitle={i18n.t.gallery.emptySubtitle}>
				{#snippet icon()}
					<Images size={26} weight="duotone" />
				{/snippet}
				{#snippet action()}
					<Button href="/admin" variant="primary" size="md">
						{i18n.t.gallery.openAdmin}
					</Button>
				{/snippet}
			</EmptyState>
		</div>
	{/if}
</main>

<style>
	.category-bar {
		position: sticky;
		top: var(--nav-height);
		z-index: 20;
		background: linear-gradient(to bottom, var(--bg-base) 78%, rgba(30, 30, 30, 0));
	}

	.category-bar__inner {
		max-width: var(--container-max);
		margin: 0 auto;
		padding: 0.2rem 1rem 0.15rem;
		display: flex;
		justify-content: center;
	}

	@media (min-width: 1024px) {
		.category-bar__inner {
			padding: 0.25rem 1.75rem 0.2rem;
		}
	}

	.gallery-wrap {
		max-width: var(--container-max);
		margin: 0 auto;
		padding: 0.5rem 1rem 2rem;
	}

	@media (min-width: 1024px) {
		.gallery-wrap {
			padding: 0.5rem 1.75rem 2.5rem;
		}
	}

	.gallery-empty {
		max-width: 440px;
		margin: 3.5rem auto 0;
	}

	.skeleton-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--grid-gap-mobile);
	}

	@media (min-width: 768px) {
		.skeleton-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
			gap: var(--grid-gap-desktop);
		}
	}

	.skeleton-card {
		border-radius: var(--radius-sm);
		background: linear-gradient(90deg, var(--bg-surface) 25%, var(--bg-elevated) 50%, var(--bg-surface) 75%);
		background-size: 200% 100%;
		animation: shimmer 1.4s ease-in-out infinite;
	}

	@keyframes shimmer {
		to {
			background-position: -200% 0;
		}
	}
</style>
