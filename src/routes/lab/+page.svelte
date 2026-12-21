<script lang="ts">
	import Flask from 'phosphor-svelte/lib/Flask';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import BrandLogo from '$components/BrandLogo.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import Button from '$components/ui/Button.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { getSupabase } from '$lib/supabase';
	import type { LabItem } from '$types/studio';

	let labItems = $state<LabItem[]>([]);

	$effect(() => {
		loadLab();
	});

	async function loadLab() {
		const supabase = getSupabase();
		if (!supabase) return;
		const { data } = await supabase
			.from('lab_items')
			.select('*')
			.order('sort_order', { ascending: true })
			.order('created_at', { ascending: false });
		labItems = (data as LabItem[]) ?? [];
	}
</script>

<svelte:head>
	<title>Lab — {studioConfig.name}</title>
</svelte:head>

<div class="page">
	<header class="page__header">
		<a href="/" aria-label="{studioConfig.name} Home">
			<BrandLogo variant="white" size="sm" />
		</a>
		<h1 class="page__title">{i18n.t.lab.title}</h1>
		<p class="page__subtitle">{i18n.t.lab.subtitle}</p>
	</header>

	{#if labItems.length > 0}
		<div class="lab-grid">
			{#each labItems as item (item.id)}
				<a href={item.live_url} target="_blank" rel="noopener noreferrer" class="lab-card">
					{#if item.cover_url}
						<div class="lab-card__cover">
							<img src={item.cover_url} alt={i18n.pick(item.title_en, item.title_my)} loading="lazy" />
						</div>
					{/if}
					<div class="lab-card__body">
						<div class="lab-card__top">
							<h2>{i18n.pick(item.title_en, item.title_my)}</h2>
							<ArrowUpRight size={18} />
						</div>
						<p>{i18n.pick(item.summary_en, item.summary_my)}</p>
						{#if item.tags.length > 0}
							<div class="lab-tags">
								{#each item.tags as tag (tag)}
									<span class="lab-tag">{tag}</span>
								{/each}
							</div>
						{/if}
					</div>
				</a>
			{/each}
		</div>
	{:else}
		<div class="page__empty">
			<EmptyState title={i18n.t.lab.emptyTitle} subtitle={i18n.t.lab.emptySubtitle}>
				{#snippet icon()}
					<Flask size={26} weight="duotone" />
				{/snippet}
				{#snippet action()}
					<Button href="/admin/lab" variant="secondary" size="md">
						{i18n.t.gallery.openAdmin}
					</Button>
				{/snippet}
			</EmptyState>
		</div>
	{/if}
</div>

<style>
	.page {
		max-width: 1120px;
		margin: 0 auto;
		padding: 1.5rem 1.25rem 3rem;
	}

	.page__header {
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
		margin-bottom: 2.5rem;
	}

	.page__title {
		margin-top: 1.25rem;
		font-size: var(--text-3xl);
		font-weight: 700;
	}

	.page__subtitle {
		color: var(--text-muted);
		max-width: 52ch;
	}

	.page__empty {
		max-width: 440px;
		margin: 2rem auto 0;
	}

	.lab-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(290px, 1fr));
		gap: 1.25rem;
	}

	.lab-card {
		display: flex;
		flex-direction: column;
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		overflow: hidden;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--color-primary);
			transform: translateY(-2px);
		}
	}

	.lab-card__cover {
		aspect-ratio: 16 / 10;
		background-color: var(--bg-elevated);
		overflow: hidden;
	}

	.lab-card__cover img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.lab-card__body {
		padding: 1.15rem 1.25rem 1.35rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.lab-card__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.lab-card__top h2 {
		font-size: var(--text-lg);
		font-weight: 600;
	}

	.lab-card__body p {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.lab-tags {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
		margin-top: 0.35rem;
	}

	.lab-tag {
		font-size: var(--text-xs);
		padding: 0.18rem 0.6rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-elevated);
		color: var(--text-secondary);
	}
</style>
