<script lang="ts">
	import ShoppingBag from 'phosphor-svelte/lib/ShoppingBag';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
</script>

<svelte:head>
	<title>{i18n.t.products.title} — {studioConfig.name}</title>
</svelte:head>

<div class="page">
	<header class="page__header">
		<h1 class="page__title">{i18n.t.products.title}</h1>
		<p class="page__subtitle">{i18n.t.products.subtitle}</p>
	</header>

	<div class="page__empty">
		<EmptyState title={i18n.t.products.emptyTitle} subtitle={i18n.t.products.emptySubtitle}>
			{#snippet icon()}
				<ShoppingBag size={26} weight="duotone" />
			{/snippet}
		</EmptyState>
	</div>
</div>

<style>
	.page {
		max-width: var(--container-max);
		margin: 0 auto;
		padding: 1.75rem 1rem 3rem;
	}

	@media (min-width: 1024px) {
		.page {
			padding: 2rem 1.75rem 3.5rem;
		}
	}

	.page__header {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.65rem;
		margin-bottom: 2.25rem;
	}

	.page__title {
		font-size: clamp(1.375rem, 5.4vw, var(--text-3xl));
		font-weight: 700;
	}

	.page__subtitle {
		font-size: var(--text-base);
		line-height: 1.6;
		color: var(--text-muted);
		max-width: 52ch;
	}

	.page__empty {
		max-width: 440px;
		margin: 2rem auto 0;
	}
</style>
