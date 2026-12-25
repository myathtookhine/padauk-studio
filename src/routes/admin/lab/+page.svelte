<script lang="ts">
	import { flip } from 'svelte/animate';
	import Plus from 'phosphor-svelte/lib/Plus';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import Flask from 'phosphor-svelte/lib/Flask';
	import FilmStrip from 'phosphor-svelte/lib/FilmStrip';
	import MagnifyingGlassPlus from 'phosphor-svelte/lib/MagnifyingGlassPlus';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import ArrowUp from 'phosphor-svelte/lib/ArrowUp';
	import ArrowDown from 'phosphor-svelte/lib/ArrowDown';
	import ArrowLineUp from 'phosphor-svelte/lib/ArrowLineUp';
	import DotsSixVertical from 'phosphor-svelte/lib/DotsSixVertical';
	import Button from '$components/ui/Button.svelte';
	import Badge from '$components/ui/Badge.svelte';
	import Modal from '$components/ui/Modal.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import { getSupabase } from '$lib/supabase';
	import { toast } from '$lib/stores/toast.svelte';
	import { isVideoUrl } from '$lib/utils/image';
	import type { LabItem } from '$types/studio';

	let items = $state<LabItem[]>([]);
	let loading = $state(true);
	let reordering = $state(false);

	let listEl = $state<HTMLDivElement | null>(null);
	let draggedId = $state<string | null>(null);
	let draggedItem = $state<LabItem | null>(null);
	let floatingLeft = $state(0);
	let floatingTop = $state(0);
	let floatingWidth = $state(0);
	let floatingHeight = $state(0);

	let dragStartList: LabItem[] = [];
	let pointerOffsetInRow = 0;
	let holdTimer: ReturnType<typeof setTimeout> | null = null;
	let pendingDragId: string | null = null;
	let pressStartX = 0;
	let pressStartY = 0;
	let lastPointerY = 0;
	let activePointerId: number | null = null;
	let suppressClickUntil = 0;
	let autoScrollFrame: number | null = null;
	let lastSwapTime = 0;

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
		if (status === 'archived') return 'warning';
		return 'draft';
	}

	function statusLabel(status: LabItem['status']) {
		if (status === 'live') return 'Live';
		if (status === 'experiment') return 'Experiment';
		if (status === 'archived') return 'Archived';
		return 'Draft';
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

	async function persistOrder(
		nextList: LabItem[],
		successMessage: string,
		previousList: LabItem[] = items
	) {
		const supabase = getSupabase();
		if (!supabase || reordering) return;

		const previous = previousList;
		const normalized = nextList.map((item, idx) => ({ ...item, sort_order: idx }));
		const changed = normalized.filter((item) => {
			const old = previous.find((p) => p.id === item.id);
			return !old || old.sort_order !== item.sort_order;
		});

		items = normalized;
		if (changed.length === 0) return;

		reordering = true;
		try {
			const results = await Promise.all(
				changed.map((item) =>
					supabase
						.from('lab_items')
						.update({ sort_order: item.sort_order })
						.eq('id', item.id)
						.select('id')
				)
			);

			const failed = results.find((res) => res.error || !res.data?.length);
			if (failed) {
				items = previous;
				toast.error(failed.error?.message ?? 'Could not save lab order.');
				return;
			}

			toast.success(successMessage);
		} catch (err) {
			items = previous;
			toast.error(err instanceof Error ? err.message : 'Could not save lab order.');
		} finally {
			reordering = false;
		}
	}

	function moveItem(fromIndex: number, toIndex: number, message = 'Lab order updated') {
		if (reordering) return;
		if (fromIndex === toIndex || toIndex < 0 || toIndex >= items.length) return;
		const previous = items;
		const next = [...items];
		const [moved] = next.splice(fromIndex, 1);
		next.splice(toIndex, 0, moved);
		persistOrder(next, message, previous);
	}

	function clearHoldTimer() {
		if (holdTimer) {
			clearTimeout(holdTimer);
			holdTimer = null;
		}
		pendingDragId = null;
	}

	function stopAutoScroll() {
		if (autoScrollFrame !== null) {
			cancelAnimationFrame(autoScrollFrame);
			autoScrollFrame = null;
		}
	}

	function preventTouchScroll(e: TouchEvent) {
		if (draggedId) e.preventDefault();
	}

	function updateLiveOrder(pointerY: number) {
		if (!listEl || !draggedId) return;
		const now = performance.now();
		if (now - lastSwapTime < 90) return;

		const currentIdx = items.findIndex((item) => item.id === draggedId);
		if (currentIdx < 0) return;

		const rows = Array.from(listEl.querySelectorAll<HTMLElement>('[data-lab-id]'));
		const centerY = pointerY - pointerOffsetInRow + floatingHeight / 2;

		let targetIdx = currentIdx;
		for (let i = 0; i < rows.length; i++) {
			if (i === currentIdx) continue;
			const rect = rows[i].getBoundingClientRect();
			const midY = rect.top + rect.height / 2;
			if (i < currentIdx && centerY < midY) {
				targetIdx = i;
				break;
			}
			if (i > currentIdx && centerY > midY) {
				targetIdx = i;
			}
		}

		if (targetIdx !== currentIdx) {
			const next = [...items];
			const [moved] = next.splice(currentIdx, 1);
			next.splice(targetIdx, 0, moved);
			items = next;
			lastSwapTime = now;
			if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
				navigator.vibrate(6);
			}
		}
	}

	function runAutoScroll() {
		if (!draggedId) {
			stopAutoScroll();
			return;
		}
		const topEdge = 90;
		const bottomEdge = window.innerHeight - 115;
		let delta = 0;
		if (lastPointerY < topEdge) {
			delta = -Math.ceil(((topEdge - lastPointerY) / topEdge) * 14);
		} else if (lastPointerY > bottomEdge) {
			delta = Math.ceil(((lastPointerY - bottomEdge) / 115) * 14);
		}
		if (delta !== 0) {
			window.scrollBy(0, delta);
			updateLiveOrder(lastPointerY);
		}
		autoScrollFrame = requestAnimationFrame(runAutoScroll);
	}

	function activatePointerDrag(id: string, clientY: number) {
		const idx = items.findIndex((item) => item.id === id);
		if (idx < 0 || !listEl) return;

		const rowEl = listEl.querySelector<HTMLElement>(`[data-lab-id="${id}"]`);
		if (!rowEl) return;

		const rect = rowEl.getBoundingClientRect();
		dragStartList = [...items];
		draggedItem = items[idx];
		draggedId = id;
		floatingLeft = rect.left;
		floatingTop = rect.top;
		floatingWidth = rect.width;
		floatingHeight = rect.height;
		pointerOffsetInRow = clientY - rect.top;
		lastPointerY = clientY;
		lastSwapTime = 0;

		if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
			navigator.vibrate(14);
		}
		window.addEventListener('touchmove', preventTouchScroll, { passive: false });
		stopAutoScroll();
		autoScrollFrame = requestAnimationFrame(runAutoScroll);
	}

	function detachPointerListeners() {
		window.removeEventListener('pointermove', handleGlobalPointerMove);
		window.removeEventListener('pointerup', handleGlobalPointerEnd);
		window.removeEventListener('pointercancel', handleGlobalPointerCancel);
		window.removeEventListener('touchmove', preventTouchScroll);
		stopAutoScroll();
	}

	function attachPointerListeners() {
		window.addEventListener('pointermove', handleGlobalPointerMove);
		window.addEventListener('pointerup', handleGlobalPointerEnd);
		window.addEventListener('pointercancel', handleGlobalPointerCancel);
	}

	function handleGlobalPointerMove(e: PointerEvent) {
		if (activePointerId !== null && e.pointerId !== activePointerId) return;

		if (pendingDragId && !draggedId) {
			const moved = Math.hypot(e.clientX - pressStartX, e.clientY - pressStartY);
			if (moved > 12) {
				clearHoldTimer();
				detachPointerListeners();
				activePointerId = null;
			}
			return;
		}

		if (!draggedId) return;
		lastPointerY = e.clientY;
		floatingTop = e.clientY - pointerOffsetInRow;
		updateLiveOrder(e.clientY);
	}

	function finishPointerDrag(commit: boolean) {
		clearHoldTimer();
		detachPointerListeners();
		activePointerId = null;

		const wasDragging = draggedId !== null;
		const previous = dragStartList;

		draggedId = null;
		draggedItem = null;
		dragStartList = [];

		if (wasDragging) {
			suppressClickUntil = Date.now() + 300;
			if (!commit) {
				items = previous;
				return;
			}
			const orderChanged = items.some((item, idx) => previous[idx]?.id !== item.id);
			if (orderChanged) {
				persistOrder(items, 'Lab order updated', previous);
			}
		}
	}

	function handleGlobalPointerEnd(e: PointerEvent) {
		if (activePointerId !== null && e.pointerId !== activePointerId) return;
		finishPointerDrag(true);
	}

	function handleGlobalPointerCancel(e: PointerEvent) {
		if (activePointerId !== null && e.pointerId !== activePointerId) return;
		finishPointerDrag(false);
	}

	function startHandlePointerDown(e: PointerEvent, id: string) {
		if (reordering || items.length <= 1 || !e.isPrimary) return;
		if (e.pointerType === 'mouse' && e.button !== 0) return;

		e.stopPropagation();
		e.preventDefault();

		clearHoldTimer();
		activePointerId = e.pointerId;
		pressStartX = e.clientX;
		pressStartY = e.clientY;
		try {
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		} catch {
			// Ignore if synthetic or unsupported
		}
		attachPointerListeners();
		activatePointerDrag(id, e.clientY);
	}

	function startRowPointerDown(e: PointerEvent, id: string) {
		if (reordering || items.length <= 1 || !e.isPrimary) return;
		if (e.pointerType === 'mouse') return;

		const target = e.target as HTMLElement | null;
		if (target?.closest('button')) return;

		const rowEl = e.currentTarget as HTMLElement;
		clearHoldTimer();
		activePointerId = e.pointerId;
		pressStartX = e.clientX;
		pressStartY = e.clientY;
		pendingDragId = id;
		const startY = e.clientY;
		attachPointerListeners();

		holdTimer = setTimeout(() => {
			if (pendingDragId === id) {
				pendingDragId = null;
				try {
					rowEl.setPointerCapture(e.pointerId);
				} catch {
					// Ignore if pointer already ended
				}
				activatePointerDrag(id, startY);
			}
		}, 260);
	}

	function handleRowClickCapture(e: MouseEvent) {
		if (Date.now() < suppressClickUntil) {
			e.preventDefault();
			e.stopPropagation();
		}
	}

	$effect(() => {
		return () => {
			clearHoldTimer();
			detachPointerListeners();
		};
	});
</script>

<section class="section-head">
	<div>
		<h1>Lab</h1>
		<p>Hold and drag or use the arrows to order your lab showcases. Click any thumbnail to preview.</p>
	</div>
	<div class="section-head__desktop-action">
		<Button href="/admin/lab/new" variant="primary" size="sm">
			<Plus size={16} weight="bold" />
			<span>Add Project</span>
		</Button>
	</div>
</section>

<a href="/admin/lab/new" class="admin-fab" aria-label="Add Project" title="Add Project">
	<Plus size={24} weight="bold" />
</a>

{#if loading}
	<div class="lab-list">
		{#each Array(3) as _, i (i)}
			<Skeleton height="122px" radius="var(--radius-md)" />
		{/each}
	</div>
{:else if items.length > 0}
	<div class="lab-list" role="list" bind:this={listEl}>
		{#each items as item, idx (item.id)}
			<div
				animate:flip={{ duration: 180 }}
				class={['lab-row', draggedId === item.id && 'lab-row--ghost']}
				role="listitem"
				data-lab-id={item.id}
				style:min-height={draggedId === item.id ? `${floatingHeight}px` : undefined}
				onpointerdown={(e) => startRowPointerDown(e, item.id)}
				onclickcapture={handleRowClickCapture}
				oncontextmenu={(e) => {
					if (draggedId || pendingDragId) e.preventDefault();
				}}
			>
				{#if draggedId === item.id}
					<div class="ghost-slot" aria-hidden="true">
						<span class="ghost-slot__badge">#{idx + 1}</span>
						<span>Drop here</span>
					</div>
				{/if}
				<div class="lab-row__main">
						{#if items.length > 1}
							<span
								class="drag-handle"
								title="Hold and drag to reorder"
								aria-hidden="true"
								onpointerdown={(e) => startHandlePointerDown(e, item.id)}
							>
								<DotsSixVertical size={18} weight="bold" />
							</span>
						{/if}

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
							<div class="lab-row__title-line">
								<span class="order-num">#{idx + 1}</span>
								<strong>{item.title_en}</strong>
							</div>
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
					</div>

					<div class="lab-row__actions">
						{#if items.length > 1}
							<div class="order-group" role="group" aria-label="Reorder {item.title_en}">
								<Button
									variant="icon"
									size="sm"
									disabled={idx === 0 || reordering}
									ariaLabel="Move project to top"
									onclick={() => moveItem(idx, 0, 'Moved project to top')}
								>
									<ArrowLineUp size={15} weight="bold" />
								</Button>
								<Button
									variant="icon"
									size="sm"
									disabled={idx === 0 || reordering}
									ariaLabel="Move up"
									onclick={() => moveItem(idx, idx - 1)}
								>
									<ArrowUp size={15} weight="bold" />
								</Button>
								<Button
									variant="icon"
									size="sm"
									disabled={idx === items.length - 1 || reordering}
									ariaLabel="Move down"
									onclick={() => moveItem(idx, idx + 1)}
								>
									<ArrowDown size={15} weight="bold" />
								</Button>
							</div>
						{/if}
						<Button href="/admin/lab/{item.id}" variant="icon" size="sm" ariaLabel="Edit project">
							<PencilSimple size={15} />
						</Button>
					</div>
			</div>
		{/each}
	</div>

	{#if draggedItem}
		<div
			class="lab-row lab-row--floating"
			aria-hidden="true"
			style:left="{floatingLeft}px"
			style:top="{floatingTop}px"
			style:width="{floatingWidth}px"
		>
			<div class="lab-row__main">
				<span class="drag-handle drag-handle--active">
					<DotsSixVertical size={18} weight="bold" />
				</span>
				{#if draggedItem.cover_url && !isVideoUrl(draggedItem.cover_url)}
					<div class="lab-row__thumb">
						<img src={draggedItem.cover_url} alt="" />
					</div>
				{:else}
					<div class="lab-row__thumb lab-row__thumb--empty">
						<Flask size={24} weight="duotone" />
					</div>
				{/if}
				<div class="lab-row__info">
					<div class="lab-row__title-line">
						<span class="order-num order-num--active">
							#{items.findIndex((item) => item.id === draggedItem?.id) + 1}
						</span>
						<strong>{draggedItem.title_en}</strong>
					</div>
					<span>{draggedItem.live_url}</span>
				</div>
			</div>
		</div>
	{/if}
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
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.85rem 1rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		transition: border-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-default);
		}
	}

	@media (min-width: 640px) {
		.lab-row {
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 1rem;
		}
	}

	.lab-row--ghost {
		background-color: rgba(250, 179, 4, 0.05);
		border: 1.5px dashed rgba(250, 179, 4, 0.5);
		touch-action: none;
	}

	.lab-row--ghost > .lab-row__main,
	.lab-row--ghost > .lab-row__actions {
		visibility: hidden;
		pointer-events: none;
	}

	.ghost-slot {
		position: absolute;
		inset: 0;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--color-primary);
		opacity: 0.9;
		pointer-events: none;
	}

	.ghost-slot__badge {
		padding: 0.1rem 0.45rem;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary-soft);
		font-variant-numeric: tabular-nums;
	}

	.lab-row--floating {
		position: fixed;
		z-index: 60;
		margin: 0;
		pointer-events: none;
		border-color: var(--color-primary);
		background-color: var(--bg-elevated);
		box-shadow: 0 18px 44px rgba(0, 0, 0, 0.55);
		transform: scale(1.015);
		user-select: none;
		-webkit-user-select: none;
		transition: none;
	}

	.lab-row__main {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		flex: 1;
		min-width: 0;
	}

	.drag-handle {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 36px;
		min-height: 44px;
		color: var(--text-subtle);
		cursor: grab;
		flex-shrink: 0;
		margin-left: -0.45rem;
		touch-action: none;
		user-select: none;
		-webkit-user-select: none;
		-webkit-touch-callout: none;
		transition: color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-secondary);
		}

		&:active {
			cursor: grabbing;
			color: var(--color-primary);
		}
	}

	.drag-handle--active {
		color: var(--color-primary);
	}

	.lab-row__title-line {
		display: flex;
		align-items: center;
		gap: 0.45rem;
		min-width: 0;
	}

	.order-num {
		font-size: 11px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--text-muted);
		padding: 0.08rem 0.4rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		flex-shrink: 0;
	}

	.order-num--active {
		background-color: var(--color-primary-soft);
		border-color: rgba(250, 179, 4, 0.35);
		color: var(--color-primary);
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
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		flex-shrink: 0;
		padding-top: 0.65rem;
		border-top: 1px solid var(--border-subtle);
	}

	.order-group {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}

	@media (min-width: 640px) {
		.lab-row__actions {
			justify-content: flex-end;
			padding-top: 0;
			border-top: none;
		}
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

	.section-head__desktop-action {
		display: none;
	}

	.admin-fab {
		position: fixed;
		right: 1.15rem;
		bottom: calc(4.75rem + env(safe-area-inset-bottom));
		z-index: 35;
		width: 56px;
		height: 56px;
		border-radius: 9999px;
		background-color: var(--color-primary);
		color: var(--color-primary-ink);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		box-shadow:
			0 8px 24px rgba(245, 180, 0, 0.34),
			0 4px 12px rgba(0, 0, 0, 0.42);
		transition:
			transform var(--duration-fast) var(--ease-out),
			background-color var(--duration-fast) var(--ease-out);

		&:active {
			transform: scale(0.94);
		}
	}

	@media (max-width: 767px) {
		.lab-list {
			padding-bottom: 4.75rem;
		}
	}

	@media (min-width: 768px) {
		.section-head__desktop-action {
			display: block;
		}

		.admin-fab {
			display: none;
		}
	}
</style>
