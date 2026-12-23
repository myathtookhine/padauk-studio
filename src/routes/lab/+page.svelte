<script lang="ts">
	import { browser } from '$app/environment';
	import Flask from 'phosphor-svelte/lib/Flask';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import Button from '$components/ui/Button.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { getSupabase, isSupabaseConfigured } from '$lib/supabase';
	import { network } from '$lib/stores/network.svelte';
	import { isVideoUrl } from '$lib/utils/image';
	import { trackLabClick } from '$lib/utils/analytics';
	import type { LabItem } from '$types/studio';

	let labItems = $state<LabItem[]>([]);
	let loading = $state(isSupabaseConfigured());
	let prefersReducedMotion = $state(false);

	$effect(() => {
		void network.reconnectCount;
		loadLab();
	});

	$effect(() => {
		if (!browser) return;
		const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
		prefersReducedMotion = mq.matches;
		const onChange = (e: MediaQueryListEvent) => {
			prefersReducedMotion = e.matches;
		};
		mq.addEventListener('change', onChange);
		return () => mq.removeEventListener('change', onChange);
	});

	async function loadLab() {
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}
		loading = true;
		try {
			const { data } = await supabase
				.from('lab_items')
				.select('*')
				.order('sort_order', { ascending: true })
				.order('created_at', { ascending: false });
			labItems = (data as LabItem[]) ?? [];
		} finally {
			loading = false;
		}
	}
</script>

<svelte:head>
	<title>Lab — {studioConfig.name}</title>
</svelte:head>

<div class="page">
	<header class="page__header">
		<h1 class="page__title">{i18n.t.lab.title}</h1>
		<p class="page__subtitle">{i18n.t.lab.subtitle}</p>
	</header>

	{#if loading}
		<div class="lab-grid">
			{#each Array(3) as _, idx (idx)}
				<div class="lab-skeleton-card">
					<Skeleton height="220px" radius="var(--radius-lg) var(--radius-lg) 0 0" />
					<div class="lab-skeleton-card__body">
						<Skeleton height="1.25rem" width="60%" />
						<Skeleton height="0.85rem" width="90%" />
						<Skeleton height="0.85rem" width="70%" />
					</div>
				</div>
			{/each}
		</div>
	{:else if labItems.length > 0}
		<div class="lab-grid">
			{#each labItems as item (item.id)}
				<a
					href={item.live_url}
					target="_blank"
					rel="noopener noreferrer"
					class="lab-card"
					onclick={() => trackLabClick(item.id)}
				>
					{#if item.cover_url}
						<div class="lab-card__cover">
							{#if isVideoUrl(item.cover_url)}
								<video
									src={item.cover_url}
									autoplay={!prefersReducedMotion}
									muted
									loop
									playsinline
									preload="metadata"
								></video>
							{:else}
								<img src={item.cover_url} alt={i18n.pick(item.title_en, item.title_my)} loading="lazy" />
							{/if}
						</div>
					{/if}
					<div class="lab-card__body">
						<div class="lab-card__top">
							<h2>{i18n.pick(item.title_en, item.title_my)}</h2>
							<span class="lab-card__arrow" aria-hidden="true">
								<ArrowUpRight size={18} />
							</span>
						</div>
						<span class={['lab-status', `lab-status--${item.status}`]}>
							{i18n.t.lab.status[item.status]}
						</span>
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

	.lab-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
	}

	@media (min-width: 640px) {
		.lab-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			gap: var(--grid-gap-desktop);
		}
	}

	@media (min-width: 1024px) {
		.lab-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	.lab-skeleton-card {
		display: flex;
		flex-direction: column;
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		overflow: hidden;
	}

	.lab-skeleton-card__body {
		padding: 1.15rem 1.25rem 1.35rem;
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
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

	@media (prefers-reduced-motion: reduce) {
		.lab-card:hover {
			transform: none;
		}
	}

	.lab-card__cover {
		aspect-ratio: 4 / 3;
		background-color: var(--bg-elevated);
		overflow: hidden;
	}

	.lab-card__cover img,
	.lab-card__cover video {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.lab-card__body {
		padding: 1.15rem 1.25rem 1.35rem;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.lab-card__top {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.lab-card__top h2 {
		font-size: var(--text-lg);
		font-weight: 600;
	}

	.lab-card__arrow {
		display: inline-flex;
		padding-top: 0.15rem;
		color: var(--text-secondary);
		flex-shrink: 0;
	}

	.lab-status {
		align-self: flex-start;
		font-size: var(--text-xs);
		font-weight: 500;
		padding: 0.12rem 0.5rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-elevated);
		color: var(--text-secondary);
	}

	.lab-status--live {
		background-color: var(--color-success-soft);
		color: var(--color-success);
	}

	.lab-status--experiment {
		background-color: var(--color-primary-soft);
		color: var(--color-primary);
	}

	.lab-status--archived {
		background-color: transparent;
		border: 1px dashed var(--text-muted);
		color: var(--text-secondary);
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
