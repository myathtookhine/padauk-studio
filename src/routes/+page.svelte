<script lang="ts">
	import { browser } from '$app/environment';
	import Images from 'phosphor-svelte/lib/Images';
	import Buildings from 'phosphor-svelte/lib/Buildings';
	import Palette from 'phosphor-svelte/lib/Palette';
	import SquaresFour from 'phosphor-svelte/lib/SquaresFour';
	import MasonryGrid from '$components/MasonryGrid.svelte';
	import GalleryHall3D from '$components/GalleryHall3D.svelte';
	import HomeStudio3D from '$components/HomeStudio3D.svelte';
	import Tabs from '$components/ui/Tabs.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { getSupabase, isSupabaseConfigured } from '$lib/supabase';
	import { network } from '$lib/stores/network.svelte';
	import { galleryView, type GalleryViewMode } from '$lib/stores/galleryView.svelte';
	import { getArtworkCategoryIds } from '$lib/utils/artwork';
	import { trackCategoryClick } from '$lib/utils/analytics';
	import type { Artwork, Category } from '$types/studio';

	let activeCategory = $state('all');
	let artworks = $state<Artwork[]>(galleryView.cachedArtworks);
	let categories = $state<Category[]>(galleryView.cachedCategories);
	let enableStudio = $state(true);
	let enableGallery = $state(true);
	let loading = $state(isSupabaseConfigured() && !galleryView.hasCache);

	// Smooth overlay transition between 3D modes and Grid view
	let switchOverlayVisible = $state(false);
	let switchShowSpinner = $state(false);
	let switchTargetMode = $state<GalleryViewMode>('studio');
	let gridEntering = $state(false);
	let isSwitching = false;
	let switchTimer: ReturnType<typeof setTimeout> | null = null;
	let spinnerTimer: ReturnType<typeof setTimeout> | null = null;
	let fallbackRevealTimer: ReturnType<typeof setTimeout> | null = null;

	$effect(() => {
		void network.reconnectCount;
		loadGallery();
	});

	$effect(() => {
		return () => {
			if (switchTimer) clearTimeout(switchTimer);
			if (spinnerTimer) clearTimeout(spinnerTimer);
			if (fallbackRevealTimer) clearTimeout(fallbackRevealTimer);
		};
	});

	function sameArtworkList(a: Artwork[], b: Artwork[]): boolean {
		if (a.length !== b.length) return false;
		for (let i = 0; i < a.length; i++) {
			const x = a[i];
			const y = b[i];
			if (
				x.id !== y.id ||
				x.updated_at !== y.updated_at ||
				x.sort_order !== y.sort_order ||
				x.featured !== y.featured ||
				x.slug !== y.slug ||
				x.title_en !== y.title_en ||
				x.title_my !== y.title_my ||
				x.images?.[0]?.url !== y.images?.[0]?.url
			) {
				return false;
			}
		}
		return true;
	}

	function sameCategoryList(a: Category[], b: Category[]): boolean {
		if (a.length !== b.length) return false;
		for (let i = 0; i < a.length; i++) {
			if (
				a[i].id !== b[i].id ||
				a[i].sort_order !== b[i].sort_order ||
				a[i].name_en !== b[i].name_en ||
				a[i].name_my !== b[i].name_my
			) {
				return false;
			}
		}
		return true;
	}

	async function loadGallery() {
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}

		if (!galleryView.hasCache) {
			loading = true;
		}
		try {
			const [artRes, catRes, settingsRes] = await Promise.all([
				supabase
					.from('artworks')
					.select('*')
					.eq('status', 'published')
					.order('sort_order', { ascending: true })
					.order('created_at', { ascending: false }),
				supabase.from('categories').select('*').order('sort_order', { ascending: true }),
				supabase
					.from('studio_settings')
					.select('enable_studio, enable_gallery')
					.eq('id', 'default')
					.maybeSingle()
			]);

			const nextEnableStudio = settingsRes.data?.enable_studio ?? true;
			const nextEnableGallery = settingsRes.data?.enable_gallery ?? true;
			enableStudio = nextEnableStudio;
			enableGallery = nextEnableGallery;

			if (galleryView.mode === 'studio' && !nextEnableStudio) {
				galleryView.setMode(nextEnableGallery ? 'hall' : 'grid');
			} else if (galleryView.mode === 'hall' && !nextEnableGallery) {
				galleryView.setMode(nextEnableStudio ? 'studio' : 'grid');
			}

			const nextArtworks = (artRes.data as Artwork[]) ?? [];
			const nextCategories = (catRes.data as Category[]) ?? [];
			// Keep existing array references when unchanged so GalleryHall3D does not
			// tear down and rebuild its WebGL scene & scroll listeners mid-interaction.
			if (!sameArtworkList(artworks, nextArtworks)) {
				artworks = nextArtworks;
			}
			if (!sameCategoryList(categories, nextCategories)) {
				categories = nextCategories;
			}
			galleryView.setCache(nextArtworks, nextCategories);
			if (activeCategory === 'all' && nextArtworks.some((a) => a.featured)) {
				activeCategory = 'featured';
			}
		} finally {
			loading = false;
		}
	}

	function finishSwitchOverlay() {
		if (spinnerTimer) {
			clearTimeout(spinnerTimer);
			spinnerTimer = null;
		}
		if (fallbackRevealTimer) {
			clearTimeout(fallbackRevealTimer);
			fallbackRevealTimer = null;
		}
		switchShowSpinner = false;
		switchOverlayVisible = false;
		isSwitching = false;
	}

	function fallbackToGrid() {
		if (switchTimer) {
			clearTimeout(switchTimer);
			switchTimer = null;
		}
		galleryView.setMode('grid');
		finishSwitchOverlay();
		if (browser) window.scrollTo({ top: 0 });
	}

	function preloadThreeModule() {
		if (browser) {
			void import('three');
		}
	}

	function switchViewMode(nextMode: GalleryViewMode) {
		if (nextMode === 'studio' && !enableStudio) return;
		if (nextMode === 'hall' && !enableGallery) return;
		if (galleryView.mode === nextMode || isSwitching) return;

		const reduced =
			browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reduced) {
			galleryView.setMode(nextMode);
			if (nextMode === 'grid' && browser) window.scrollTo({ top: 0 });
			return;
		}

		const isNext3D = nextMode === 'hall' || nextMode === 'studio';
		isSwitching = true;
		switchTargetMode = nextMode;
		switchShowSpinner = isNext3D;
		switchOverlayVisible = true;

		if (isNext3D) {
			preloadThreeModule();
		}

		if (switchTimer) clearTimeout(switchTimer);
		switchTimer = setTimeout(() => {
			if (nextMode === 'grid') {
				gridEntering = true;
				galleryView.setMode('grid');
				if (browser) window.scrollTo({ top: 0 });
				requestAnimationFrame(() => {
					requestAnimationFrame(() => {
						finishSwitchOverlay();
						setTimeout(() => {
							gridEntering = false;
						}, 340);
					});
				});
			} else {
				galleryView.setMode(nextMode);
				// Failsafe reveal in case WebGL takes longer
				fallbackRevealTimer = setTimeout(() => {
					finishSwitchOverlay();
				}, 5000);
			}
		}, isNext3D ? 140 : 210);
	}

	function handleHallReady() {
		if (switchOverlayVisible) {
			finishSwitchOverlay();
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

{#if galleryView.mode === 'studio' && enableStudio && !loading && artworks.length > 0}
	<HomeStudio3D
		{artworks}
		showHallOption={enableGallery}
		onSwitchMode={(mode) => switchViewMode(mode)}
		onFallbackToGrid={fallbackToGrid}
		onReady={handleHallReady}
	/>
{:else if galleryView.mode === 'hall' && enableGallery && !loading && artworks.length > 0}
	<GalleryHall3D
		{artworks}
		onSwitchToStudio={enableStudio ? () => switchViewMode('studio') : undefined}
		onSwitchToGrid={() => switchViewMode('grid')}
		onFallbackToGrid={fallbackToGrid}
		onReady={handleHallReady}
	/>
{:else if ((galleryView.mode === 'studio' && enableStudio) || (galleryView.mode === 'hall' && enableGallery)) && loading}
	<div class="hall-loading" aria-busy="true">
		<div class="hall-loading__bar">
			<div class="hall-loading__indeterminate"></div>
		</div>
	</div>
{:else}
	<div class="category-bar">
		<div class="category-bar__inner">
			<Tabs
				items={categoryTabs}
				bind:active={activeCategory}
				variant="pill"
				onchange={handleCategoryChange}
			/>
		</div>
	</div>

	<main class={['gallery-wrap', gridEntering && 'gallery-wrap--entering']}>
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
				</EmptyState>
			</div>
		{/if}
	</main>

	{#if artworks.length > 0 && (enableStudio || enableGallery)}
		<div class="grid-view-toggle" role="group" aria-label="Gallery view mode">
			{#if enableGallery}
				<button
					type="button"
					class="view-toggle__btn"
					aria-pressed="false"
					aria-label={i18n.t.gallery.viewHall}
					title={i18n.t.gallery.viewHall}
					onpointerenter={preloadThreeModule}
					onclick={() => switchViewMode('hall')}
				>
					<Buildings size={16} weight="bold" />
					<span>{i18n.t.gallery.viewHall}</span>
				</button>
			{/if}
			{#if enableStudio}
				<button
					type="button"
					class="view-toggle__btn"
					aria-pressed="false"
					aria-label={i18n.t.gallery.viewStudio}
					title={i18n.t.gallery.viewStudio}
					onpointerenter={preloadThreeModule}
					onclick={() => switchViewMode('studio')}
				>
					<Palette size={16} weight="bold" />
					<span>{i18n.t.gallery.viewStudio}</span>
				</button>
			{/if}
			<button
				type="button"
				class="view-toggle__btn view-toggle__btn--active"
				aria-pressed="true"
				aria-label={i18n.t.gallery.viewGrid}
				title={i18n.t.gallery.viewGrid}
			>
				<SquaresFour size={16} weight="bold" />
				<span>{i18n.t.gallery.viewGrid}</span>
			</button>
		</div>
	{/if}
{/if}

<div
	class={['mode-veil', switchOverlayVisible && 'mode-veil--visible']}
	aria-hidden={!switchOverlayVisible}
>
	{#if switchShowSpinner && switchOverlayVisible}
		<div class="mode-veil__loader">
			<span class="mode-veil__label">
				{switchTargetMode === 'studio' ? i18n.t.gallery.openingStudio : i18n.t.gallery.openingGallery}
			</span>
			<div class="hall-loading__bar">
				<div class="hall-loading__indeterminate"></div>
			</div>
		</div>
	{/if}
</div>

<style>
	.hall-loading {
		position: fixed;
		inset: 0;
		z-index: 10;
		background-color: #1a1a1a;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	.hall-loading__bar {
		width: 140px;
		height: 3px;
		border-radius: var(--radius-pill);
		background-color: rgba(255, 255, 255, 0.12);
		overflow: hidden;
	}

	.hall-loading__indeterminate {
		width: 45%;
		height: 100%;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary);
		animation: hallBarSlide 1.1s ease-in-out infinite;
	}

	@keyframes hallBarSlide {
		0% {
			transform: translateX(-110%);
		}
		100% {
			transform: translateX(240%);
		}
	}

	.mode-veil {
		position: fixed;
		inset: 0;
		z-index: 50;
		background-color: #1a1a1a;
		display: flex;
		align-items: center;
		justify-content: center;
		opacity: 0;
		pointer-events: none;
		transition: opacity 280ms var(--ease-out);
	}

	.mode-veil--visible {
		opacity: 1;
		pointer-events: auto;
		transition: opacity 150ms ease-out;
	}

	.mode-veil__loader {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.7rem;
	}

	.mode-veil__label {
		font-size: var(--text-xs);
		font-weight: 500;
		letter-spacing: 0.04em;
		color: var(--text-secondary);
	}

	:global(:lang(my)) .mode-veil__label {
		letter-spacing: 0;
	}

	.category-bar {
		position: sticky;
		top: var(--nav-height);
		z-index: 20;
		background: rgba(30, 30, 30, 0.84);
		backdrop-filter: blur(18px) saturate(150%);
		-webkit-backdrop-filter: blur(18px) saturate(150%);
	}

	.category-bar__inner {
		max-width: var(--container-max);
		margin: 0 auto;
		padding: 0.75rem 1rem;
		display: flex;
		justify-content: center;
	}

	@media (min-width: 1024px) {
		.category-bar__inner {
			padding: 0.85rem 1.75rem;
		}
	}

	.grid-view-toggle {
		position: fixed;
		right: 1rem;
		bottom: calc(64px + env(safe-area-inset-bottom) + 0.9rem);
		z-index: 35;
		display: inline-flex;
		align-items: center;
		gap: 3px;
		padding: 4px;
		border-radius: var(--radius-pill);
		background: rgba(24, 24, 24, 0.62);
		backdrop-filter: blur(20px) saturate(160%);
		-webkit-backdrop-filter: blur(20px) saturate(160%);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow:
			0 10px 28px rgba(0, 0, 0, 0.42),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
	}

	@media (min-width: 768px) {
		.grid-view-toggle {
			right: 1.75rem;
			bottom: 1.75rem;
		}
	}

	@media (max-width: 767px) {
		.grid-view-toggle .view-toggle__btn {
			width: 36px;
			padding: 0;
		}

		.grid-view-toggle .view-toggle__btn span {
			display: none;
		}
	}

	.view-toggle__btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		height: 36px;
		padding: 0 0.85rem;
		border-radius: var(--radius-pill);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-secondary);
		white-space: nowrap;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
		}
	}

	.view-toggle__btn--active {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);

		&:hover {
			color: var(--color-primary-ink);
		}
	}

	.gallery-wrap {
		max-width: var(--container-max);
		margin: 0 auto;
		padding: 0.75rem 1rem calc(64px + env(safe-area-inset-bottom) + 4.5rem);
	}

	.gallery-wrap--entering {
		animation: gridRiseIn 320ms var(--ease-out) both;
	}

	@keyframes gridRiseIn {
		from {
			opacity: 0;
			transform: translate3d(0, 10px, 0);
		}
		to {
			opacity: 1;
			transform: translate3d(0, 0, 0);
		}
	}

	@media (min-width: 768px) {
		.gallery-wrap {
			padding: 0.75rem 1rem 5.5rem;
		}
	}

	@media (min-width: 1024px) {
		.gallery-wrap {
			padding: 0.85rem 1.75rem 5.5rem;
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

	@media (prefers-reduced-motion: reduce) {
		.mode-veil,
		.gallery-wrap--entering {
			transition: none;
			animation: none;
		}
	}
</style>
