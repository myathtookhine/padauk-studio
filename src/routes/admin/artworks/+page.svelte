<script lang="ts">
	import Plus from 'phosphor-svelte/lib/Plus';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import Images from 'phosphor-svelte/lib/Images';
	import Button from '$components/ui/Button.svelte';
	import Badge from '$components/ui/Badge.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import { getSupabase } from '$lib/supabase';
	import type { Artwork } from '$types/studio';

	let artworks = $state<Artwork[]>([]);
	let loading = $state(true);

	$effect(() => {
		loadData();
	});

	async function loadData() {
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}
		loading = true;
		const { data } = await supabase
			.from('artworks')
			.select('*')
			.order('sort_order')
			.order('created_at', { ascending: false });
		artworks = (data as Artwork[]) ?? [];
		loading = false;
	}
</script>

<section class="section-head">
	<div>
		<h1>Artworks</h1>
		<p>Add your artworks. Images are resized for the web automatically.</p>
	</div>
	<Button href="/admin/artworks/new" variant="primary" size="sm">
		<Plus size={16} weight="bold" />
		<span>Add Artwork</span>
	</Button>
</section>

{#if loading}
	<div class="art-list">
		{#each Array(3) as _, i (i)}
			<Skeleton height="78px" radius="var(--radius-md)" />
		{/each}
	</div>
{:else if artworks.length > 0}
	<div class="art-list">
		{#each artworks as art (art.id)}
			<div class="art-row">
				<a href="/admin/artworks/{art.id}" class="art-row__main">
					<div class="art-row__thumb">
						{#if art.images[0]}
							<img src={art.images[0].url} alt={art.title_en} />
						{/if}
					</div>
					<div class="art-row__info">
						<strong>{art.title_en}</strong>
						<span>{art.medium_en || 'Untitled medium'}{art.year ? ` · ${art.year}` : ''}</span>
						<div class="badges">
							<Badge tone={art.status === 'published' ? 'success' : 'draft'}>
								{art.status === 'published' ? 'Published' : 'Draft'}
							</Badge>
							{#if art.featured}
								<Badge tone="primary">Featured</Badge>
							{/if}
							<Badge tone="neutral">{art.images.length} img</Badge>
						</div>
					</div>
				</a>
				<div class="art-row__actions">
					<Button href="/admin/artworks/{art.id}" variant="icon" size="sm" ariaLabel="Edit artwork">
						<PencilSimple size={15} />
					</Button>
				</div>
			</div>
		{/each}
	</div>
{:else}
	<EmptyState title="No artworks uploaded yet" subtitle="Upload your first painting to start building your gallery.">
		{#snippet icon()}
			<Images size={26} weight="duotone" />
		{/snippet}
		{#snippet action()}
			<Button href="/admin/artworks/new" variant="primary">Add First Artwork</Button>
		{/snippet}
	</EmptyState>
{/if}

<style>
	.section-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
	}

	.section-head h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		margin-bottom: 0.25rem;
	}

	.section-head p {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.art-list {
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
	}

	.art-row {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		padding: 0.75rem 0.9rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		transition: border-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-default);
		}
	}

	.art-row__main {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		flex: 1;
		min-width: 0;
	}

	.art-row__thumb {
		width: 56px;
		height: 56px;
		border-radius: var(--radius-xs);
		overflow: hidden;
		background-color: var(--bg-elevated);
		flex-shrink: 0;
	}

	.art-row__thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.art-row__info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}

	.art-row__info strong {
		font-size: var(--text-base);
	}

	.art-row__info > span {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.badges {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin-top: 0.15rem;
	}

	.art-row__actions {
		display: flex;
		gap: 0.65rem;
		flex-shrink: 0;
	}
</style>
