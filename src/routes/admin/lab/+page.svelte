<script lang="ts">
	import Plus from 'phosphor-svelte/lib/Plus';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import Flask from 'phosphor-svelte/lib/Flask';
	import Button from '$components/ui/Button.svelte';
	import Badge from '$components/ui/Badge.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import { getSupabase } from '$lib/supabase';
	import type { LabItem } from '$types/studio';

	let items = $state<LabItem[]>([]);
	let loading = $state(true);

	$effect(() => {
		loadLab();
	});

	async function loadLab() {
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}
		loading = true;
		const { data } = await supabase
			.from('lab_items')
			.select('*')
			.order('sort_order')
			.order('created_at', { ascending: false });
		items = (data as LabItem[]) ?? [];
		loading = false;
	}

	function statusTone(status: LabItem['status']) {
		if (status === 'live') return 'success';
		if (status === 'experiment') return 'primary';
		return 'draft';
	}
</script>

<section class="section-head">
	<div>
		<h1>Lab</h1>
		<p>Showcase external online projects, apps, and experiments.</p>
	</div>
	<Button href="/admin/lab/new" variant="primary" size="sm">
		<Plus size={16} weight="bold" />
		<span>Add Project</span>
	</Button>
</section>

{#if loading}
	<div class="list">
		{#each Array(2) as _, i (i)}
			<Skeleton height="72px" radius="var(--radius-md)" />
		{/each}
	</div>
{:else if items.length > 0}
	<div class="list">
		{#each items as item (item.id)}
			<div class="row">
				<a href="/admin/lab/{item.id}" class="row__main">
					<div class="row__info">
						<div class="row__title">
							<strong>{item.title_en}</strong>
							<Badge tone={statusTone(item.status)}>
								{item.status === 'live' ? 'Live' : item.status === 'experiment' ? 'Experiment' : 'Archived'}
							</Badge>
						</div>
						<span>{item.live_url}</span>
					</div>
				</a>
				<div class="row__actions">
					<Button href="/admin/lab/{item.id}" variant="icon" size="sm" ariaLabel="Edit">
						<PencilSimple size={15} />
					</Button>
				</div>
			</div>
		{/each}
	</div>
{:else}
	<EmptyState title="No lab projects yet" subtitle="Add links to your standalone web apps and experiments.">
		{#snippet icon()}
			<Flask size={26} weight="duotone" />
		{/snippet}
		{#snippet action()}
			<Button href="/admin/lab/new" variant="primary">Add First Project</Button>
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

	.list {
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
	}

	.row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.9rem 1.1rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		transition: border-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-default);
		}
	}

	.row__main {
		flex: 1;
		min-width: 0;
	}

	.row__info {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.row__title {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: 0.5rem;
	}

	.row__info span {
		font-size: var(--text-xs);
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.row__actions {
		display: flex;
		gap: 0.65rem;
		flex-shrink: 0;
	}
</style>
