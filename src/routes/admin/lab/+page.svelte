<script lang="ts">
	import Plus from 'phosphor-svelte/lib/Plus';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import Flask from 'phosphor-svelte/lib/Flask';
	import FilmStrip from 'phosphor-svelte/lib/FilmStrip';
	import MagnifyingGlassPlus from 'phosphor-svelte/lib/MagnifyingGlassPlus';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import Button from '$components/ui/Button.svelte';
	import Badge from '$components/ui/Badge.svelte';
	import Modal from '$components/ui/Modal.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import { getSupabase } from '$lib/supabase';
	import { isVideoUrl } from '$lib/utils/image';
	import type { LabItem } from '$types/studio';

	let items = $state<LabItem[]>([]);
	let loading = $state(true);

	let previewOpen = $state(false);
	let previewItem = $state<LabItem | null>(null);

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

	function statusLabel(status: LabItem['status']) {
		if (status === 'live') return 'Live';
		if (status === 'experiment') return 'Experiment';
		return 'Archived';
	}

	function openPreview(item: LabItem) {
		if (!item.cover_url) return;
		previewItem = item;
		previewOpen = true;
	}

	function closePreview() {
		previewOpen = false;
	}

	function handlePreviewClosed() {
		previewItem = null;
	}
</script>

<section class="section-head">
	<div>
		<h1>Lab</h1>
		<p>Showcase external online projects, apps, and experiments. Click any thumbnail to preview.</p>
	</div>
	<Button href="/admin/lab/new" variant="primary" size="sm">
		<Plus size={16} weight="bold" />
		<span>Add Project</span>
	</Button>
</section>

{#if loading}
	<div class="lab-list">
		{#each Array(3) as _, i (i)}
			<Skeleton height="122px" radius="var(--radius-md)" />
		{/each}
	</div>
{:else if items.length > 0}
	<div class="lab-list">
		{#each items as item (item.id)}
			<div class="lab-row">
				{#if item.cover_url}
					<button
						type="button"
						class="lab-row__thumb lab-row__thumb--interactive"
						aria-label="Preview {item.title_en} cover"
						onclick={() => openPreview(item)}
					>
						{#if isVideoUrl(item.cover_url)}
							<video src={item.cover_url} muted loop playsinline preload="metadata"></video>
							<span class="thumb-video" aria-hidden="true">
								<FilmStrip size={13} weight="bold" />
							</span>
						{:else}
							<img src={item.cover_url} alt={item.title_en} />
						{/if}
						<span class="thumb-zoom" aria-hidden="true">
							<MagnifyingGlassPlus size={16} weight="bold" />
						</span>
					</button>
				{:else}
					<div class="lab-row__thumb lab-row__thumb--empty" aria-hidden="true">
						<Flask size={24} weight="duotone" />
					</div>
				{/if}

				<a href="/admin/lab/{item.id}" class="lab-row__info">
					<strong>{item.title_en}</strong>
					<span>{item.live_url}</span>
					<div class="badges">
						<Badge tone={statusTone(item.status)}>
							{statusLabel(item.status)}
						</Badge>
						{#each (item.tags ?? []).slice(0, 3) as tag (tag)}
							<Badge tone="neutral">{tag}</Badge>
						{/each}
					</div>
				</a>

				<div class="lab-row__actions">
					<Button href="/admin/lab/{item.id}" variant="icon" size="sm" ariaLabel="Edit project">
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

<Modal
	bind:open={previewOpen}
	size="lg"
	title={previewItem?.title_en ?? 'Lab Preview'}
	subtitle={previewItem ? `${statusLabel(previewItem.status)} · ${previewItem.live_url}` : ''}
	onclose={handlePreviewClosed}
>
	{#if previewItem?.cover_url}
		<div class="preview-stage">
			{#if isVideoUrl(previewItem.cover_url)}
				<video
					class="preview-stage__media"
					src={previewItem.cover_url}
					controls
					autoplay
					muted
					loop
					playsinline
				></video>
			{:else}
				<img
					class="preview-stage__media"
					src={previewItem.cover_url}
					alt={previewItem.title_en}
				/>
			{/if}
		</div>
	{/if}

	{#snippet footer()}
		<div class="preview-footer-left">
			{#if previewItem?.live_url}
				<Button href={previewItem.live_url} target="_blank" variant="ghost" size="sm">
					<span>Visit Live</span>
					<ArrowUpRight size={15} weight="bold" />
				</Button>
			{/if}
		</div>
		<div class="preview-footer-actions">
			{#if previewItem}
				<Button href="/admin/lab/{previewItem.id}" variant="secondary" size="sm">
					<PencilSimple size={15} />
					<span>Edit Project</span>
				</Button>
			{/if}
			<Button variant="ghost" size="sm" onclick={closePreview}>Close</Button>
		</div>
	{/snippet}
</Modal>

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

	.lab-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.lab-row {
		display: flex;
		align-items: center;
		gap: 1rem;
		padding: 0.85rem 1rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		transition: border-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-default);
		}
	}

	.lab-row__thumb {
		position: relative;
		width: 88px;
		height: 88px;
		border-radius: var(--radius-sm);
		overflow: hidden;
		background-color: var(--bg-elevated);
		border: 1px solid var(--border-subtle);
		flex-shrink: 0;
		padding: 0;
	}

	@media (min-width: 640px) {
		.lab-row__thumb {
			width: 108px;
			height: 108px;
		}
	}

	.lab-row__thumb img,
	.lab-row__thumb video {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
		transition: transform var(--duration-fast) var(--ease-out);
	}

	.lab-row__thumb--interactive {
		cursor: zoom-in;

		&:hover {
			border-color: var(--color-primary);
		}

		&:hover img,
		&:hover video {
			transform: scale(1.04);
		}

		&:hover .thumb-zoom,
		&:focus-visible .thumb-zoom {
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.lab-row__thumb--interactive:hover img,
		.lab-row__thumb--interactive:hover video {
			transform: none;
		}
	}

	.lab-row__thumb--empty {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--text-muted);
	}

	.thumb-zoom {
		position: absolute;
		inset: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		background-color: rgba(14, 14, 14, 0.48);
		color: #ffffff;
		opacity: 0;
		transition: opacity var(--duration-fast) var(--ease-out);
	}

	.thumb-video {
		position: absolute;
		top: 6px;
		right: 6px;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 24px;
		height: 24px;
		border-radius: var(--radius-pill);
		background-color: rgba(18, 18, 18, 0.82);
		backdrop-filter: blur(6px);
		border: 1px solid rgba(255, 255, 255, 0.16);
		color: #ffffff;
	}

	.lab-row__info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.25rem 0;
	}

	.lab-row__info strong {
		font-size: var(--text-base);
		color: var(--text-primary);
		transition: color var(--duration-fast) var(--ease-out);
	}

	.lab-row__info:hover strong {
		color: var(--color-primary);
	}

	.lab-row__info > span {
		font-size: var(--text-xs);
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.badges {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin-top: 0.2rem;
	}

	.lab-row__actions {
		display: flex;
		gap: 0.65rem;
		flex-shrink: 0;
	}

	.preview-stage {
		position: relative;
		width: 100%;
		min-height: 240px;
		max-height: 60dvh;
		border-radius: var(--radius-md);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		padding: 0.75rem;
	}

	.preview-stage__media {
		max-width: 100%;
		max-height: calc(60dvh - 1.5rem);
		width: auto;
		height: auto;
		object-fit: contain;
		border-radius: var(--radius-xs);
	}

	.preview-footer-left,
	.preview-footer-actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
</style>
