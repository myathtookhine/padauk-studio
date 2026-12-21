<script lang="ts">
	import Images from 'phosphor-svelte/lib/Images';
	import BrandLogo from '$components/BrandLogo.svelte';
	import MasonryGrid from '$components/MasonryGrid.svelte';
	import Tabs from '$components/ui/Tabs.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import Button from '$components/ui/Button.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import type { Artwork } from '$types/studio';

	let activeCategory = $state('featured');

	const categoryTabs = $derived([
		{ id: 'featured', label: i18n.t.gallery.featured },
		{ id: 'all', label: i18n.t.gallery.all }
	]);

	// Will be hydrated from Supabase in Phase 2
	const artworks: Artwork[] = [];
</script>

<svelte:head>
	<title>{studioConfig.name}</title>
</svelte:head>

<header class="studio-header">
	<div class="studio-header__top">
		<a href="/" aria-label="{studioConfig.name} Home">
			<BrandLogo variant="white" size="md" />
		</a>
	</div>

	<div class="studio-header__tabs">
		<Tabs items={categoryTabs} bind:active={activeCategory} variant="minimal" />
	</div>
</header>

<main class="gallery-wrap">
	{#if artworks.length > 0}
		<MasonryGrid {artworks} />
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
	.studio-header {
		position: sticky;
		top: 0;
		z-index: 20;
		background: linear-gradient(to bottom, var(--bg-base) 75%, rgba(30, 30, 30, 0));
		padding: 1rem 1rem 0.65rem;
		max-width: var(--container-max);
		margin: 0 auto;
	}

	@media (min-width: 1024px) {
		.studio-header {
			padding: 1.35rem 1.75rem 0.75rem;
		}
	}

	.studio-header__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		margin-bottom: 0.75rem;
	}

	.studio-header__tabs {
		padding-bottom: 0.25rem;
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
</style>
