<script lang="ts">
	import { flip } from 'svelte/animate';
	import Plus from 'phosphor-svelte/lib/Plus';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import Images from 'phosphor-svelte/lib/Images';
	import ImagesSquare from 'phosphor-svelte/lib/ImagesSquare';
	import CaretLeft from 'phosphor-svelte/lib/CaretLeft';
	import CaretRight from 'phosphor-svelte/lib/CaretRight';
	import MagnifyingGlassPlus from 'phosphor-svelte/lib/MagnifyingGlassPlus';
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
	import { isUntitledArtwork, getArtworkCategoryIds } from '$lib/utils/artwork';
	import type { Artwork, Category } from '$types/studio';

	let artworks = $state<Artwork[]>([]);
	let categoryMap = $state<Record<string, string>>({});
	let loading = $state(true);
	let reordering = $state(false);

	let listEl = $state<HTMLDivElement | null>(null);
	let draggedId = $state<string | null>(null);
	let draggedArtwork = $state<Artwork | null>(null);
	let floatingLeft = $state(0);
	let floatingTop = $state(0);
	let floatingWidth = $state(0);
	let floatingHeight = $state(0);

	let dragStartList: Artwork[] = [];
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
	let previewArtwork = $state<Artwork | null>(null);
	let previewIndex = $state(0);

	const previewImages = $derived(previewArtwork?.images ?? []);
	const activePreviewImage = $derived(previewImages[previewIndex] ?? null);
	const previewSubtitle = $derived.by(() => {
		if (!previewArtwork) return '';
		const parts: string[] = [];
		if (previewArtwork.medium_en) parts.push(previewArtwork.medium_en);
		if (previewArtwork.year) parts.push(String(previewArtwork.year));
		if (previewImages.length > 1) {
			parts.push(`Image ${previewIndex + 1} of ${previewImages.length}`);
		}
		return parts.join(' · ');
	});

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
		const [artRes, catRes] = await Promise.all([
			supabase
				.from('artworks')
				.select('*')
				.order('sort_order')
				.order('created_at', { ascending: false }),
			supabase.from('categories').select('id, name_en').order('sort_order')
		]);
		artworks = (artRes.data as Artwork[]) ?? [];
		const map: Record<string, string> = {};
		for (const cat of (catRes.data as Pick<Category, 'id' | 'name_en'>[]) ?? []) {
			map[cat.id] = cat.name_en;
		}
		categoryMap = map;
		loading = false;
	}

	function getCategoryLabels(art: Artwork): string[] {
		return getArtworkCategoryIds(art)
			.map((id) => categoryMap[id])
			.filter(Boolean);
	}

	function openPreview(art: Artwork, startIndex = 0) {
		if (!art.images.length) return;
		previewArtwork = art;
		previewIndex = startIndex;
		previewOpen = true;
	}

	function closePreview() {
		previewOpen = false;
	}

	function handlePreviewClosed() {
		previewArtwork = null;
		previewIndex = 0;
	}

	function prevPreviewImage() {
		if (previewImages.length <= 1) return;
		previewIndex = (previewIndex - 1 + previewImages.length) % previewImages.length;
	}

	function nextPreviewImage() {
		if (previewImages.length <= 1) return;
		previewIndex = (previewIndex + 1) % previewImages.length;
	}

	function handleWindowKeydown(e: KeyboardEvent) {
		if (!previewOpen || previewImages.length <= 1) return;
		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			prevPreviewImage();
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			nextPreviewImage();
		}
	}

	async function persistOrder(
		nextList: Artwork[],
		successMessage: string,
		previousList: Artwork[] = artworks
	) {
		const supabase = getSupabase();
		if (!supabase || reordering) return;

		const previous = previousList;
		const normalized = nextList.map((item, idx) => ({ ...item, sort_order: idx }));
		const changed = normalized.filter((item) => {
			const old = previous.find((p) => p.id === item.id);
			return !old || old.sort_order !== item.sort_order;
		});

		artworks = normalized;
		if (changed.length === 0) return;

		reordering = true;
		try {
			const results = await Promise.all(
				changed.map((item) =>
					supabase
						.from('artworks')
						.update({ sort_order: item.sort_order })
						.eq('id', item.id)
						.select('id')
				)
			);

			const failed = results.find((res) => res.error || !res.data?.length);
			if (failed) {
				artworks = previous;
				toast.error(failed.error?.message ?? 'Could not save artwork order.');
				return;
			}

			toast.success(successMessage);
		} catch (err) {
			artworks = previous;
			toast.error(err instanceof Error ? err.message : 'Could not save artwork order.');
		} finally {
			reordering = false;
		}
	}

	function moveArtwork(fromIndex: number, toIndex: number, message = 'Homepage order updated') {
		if (reordering) return;
		if (fromIndex === toIndex || toIndex < 0 || toIndex >= artworks.length) return;
		const previous = artworks;
		const next = [...artworks];
		const [moved] = next.splice(fromIndex, 1);
		next.splice(toIndex, 0, moved);
		persistOrder(next, message, previous);
	}

	function moveToTop(index: number) {
		moveArtwork(index, 0, 'Moved to top of homepage');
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
		if (draggedId) {
			e.preventDefault();
		}
	}

	function updateLiveOrder(pointerY: number) {
		if (!listEl || !draggedId) return;
		const now = performance.now();
		if (now - lastSwapTime < 90) return;

		const currentIdx = artworks.findIndex((a) => a.id === draggedId);
		if (currentIdx < 0) return;

		const rows = Array.from(listEl.querySelectorAll<HTMLElement>('[data-art-id]'));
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
			const next = [...artworks];
			const [moved] = next.splice(currentIdx, 1);
			next.splice(targetIdx, 0, moved);
			artworks = next;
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
		const idx = artworks.findIndex((a) => a.id === id);
		if (idx < 0 || !listEl) return;

		const rowEl = listEl.querySelector<HTMLElement>(`[data-art-id="${id}"]`);
		if (!rowEl) return;

		const rect = rowEl.getBoundingClientRect();
		dragStartList = [...artworks];
		draggedArtwork = artworks[idx];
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
		draggedArtwork = null;
		dragStartList = [];

		if (wasDragging) {
			suppressClickUntil = Date.now() + 300;
			if (!commit) {
				artworks = previous;
				return;
			}
			const orderChanged = artworks.some((item, idx) => previous[idx]?.id !== item.id);
			if (orderChanged) {
				persistOrder(artworks, 'Homepage order updated', previous);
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
		if (reordering || artworks.length <= 1 || !e.isPrimary) return;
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
		if (reordering || artworks.length <= 1 || !e.isPrimary) return;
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

<svelte:window onkeydown={handleWindowKeydown} />

<section class="section-head">
	<div>
		<h1>Artworks</h1>
		<p>Hold and drag or use the arrows to set what appears at the top of your homepage.</p>
	</div>
	<div class="section-head__desktop-action">
		<Button href="/admin/artworks/new" variant="primary" size="sm">
			<Plus size={16} weight="bold" />
			<span>Add Artwork</span>
		</Button>
	</div>
</section>

<a href="/admin/artworks/new" class="admin-fab" aria-label="Add Artwork" title="Add Artwork">
	<Plus size={24} weight="bold" />
</a>

{#if loading}
	<div class="art-list">
		{#each Array(3) as _, i (i)}
			<Skeleton height="122px" radius="var(--radius-md)" />
		{/each}
	</div>
{:else if artworks.length > 0}
	<div class="art-list" role="list" bind:this={listEl}>
		{#each artworks as art, idx (art.id)}
			<div
				animate:flip={{ duration: 180 }}
				class={['art-row', draggedId === art.id && 'art-row--ghost']}
				role="listitem"
				data-art-id={art.id}
				style:min-height={draggedId === art.id ? `${floatingHeight}px` : undefined}
				onpointerdown={(e) => startRowPointerDown(e, art.id)}
				onclickcapture={handleRowClickCapture}
				oncontextmenu={(e) => {
					if (draggedId || pendingDragId) e.preventDefault();
				}}
			>
				{#if draggedId === art.id}
					<div class="ghost-slot" aria-hidden="true">
						<span class="ghost-slot__badge">#{idx + 1}</span>
						<span>Drop here</span>
					</div>
				{/if}
				<div class="art-row__main">
						{#if artworks.length > 1}
							<span
								class="drag-handle"
								title="Hold and drag to reorder"
								aria-hidden="true"
								onpointerdown={(e) => startHandlePointerDown(e, art.id)}
							>
								<DotsSixVertical size={18} weight="bold" />
							</span>
						{/if}

						{#if art.images[0]}
							<button
								type="button"
								class="art-row__thumb art-row__thumb--interactive"
								aria-label="Preview {art.title_en} ({art.images.length} {art.images.length === 1 ? 'image' : 'images'})"
								onclick={() => openPreview(art, 0)}
							>
								<img src={art.images[0].url} alt={art.title_en} />
								<span class="thumb-zoom" aria-hidden="true">
									<MagnifyingGlassPlus size={16} weight="bold" />
								</span>
								{#if art.images.length > 1}
									<span class="thumb-multi" aria-hidden="true">
										<ImagesSquare size={13} weight="bold" />
										<span>{art.images.length}</span>
									</span>
								{/if}
							</button>
						{:else}
							<div class="art-row__thumb art-row__thumb--empty" aria-hidden="true">
								<Images size={24} weight="duotone" />
							</div>
						{/if}

						<a href="/admin/artworks/{art.id}" class="art-row__info">
							<div class="art-row__title-line">
								<span class="order-num">#{idx + 1}</span>
								<strong class={[isUntitledArtwork(art) && 'title--untitled']}>
									{isUntitledArtwork(art) ? 'Untitled' : art.title_en}
								</strong>
							</div>
							<span>{art.medium_en || 'Untitled medium'}{art.year ? ` · ${art.year}` : ''}</span>
							<div class="badges">
								<Badge tone={art.status === 'published' ? 'success' : 'draft'}>
									{art.status === 'published' ? 'Published' : 'Draft'}
								</Badge>
								{#if art.featured}
									<Badge tone="primary">Featured</Badge>
								{/if}
								{#each getCategoryLabels(art) as catName (catName)}
									<Badge tone="neutral">{catName}</Badge>
								{/each}
								<Badge tone="neutral">
									{#if art.images.length > 1}
										<ImagesSquare size={12} weight="bold" />
									{/if}
									<span>{art.images.length} {art.images.length === 1 ? 'img' : 'imgs'}</span>
								</Badge>
							</div>
						</a>
					</div>

					<div class="art-row__actions">
						{#if artworks.length > 1}
							<div class="order-group" role="group" aria-label="Reorder {isUntitledArtwork(art) ? 'Untitled' : art.title_en}">
								<Button
									variant="icon"
									size="sm"
									disabled={idx === 0 || reordering}
									ariaLabel="Move to top of homepage"
									onclick={() => moveToTop(idx)}
								>
									<ArrowLineUp size={15} weight="bold" />
								</Button>
								<Button
									variant="icon"
									size="sm"
									disabled={idx === 0 || reordering}
									ariaLabel="Move up"
									onclick={() => moveArtwork(idx, idx - 1)}
								>
									<ArrowUp size={15} weight="bold" />
								</Button>
								<Button
									variant="icon"
									size="sm"
									disabled={idx === artworks.length - 1 || reordering}
									ariaLabel="Move down"
									onclick={() => moveArtwork(idx, idx + 1)}
								>
									<ArrowDown size={15} weight="bold" />
								</Button>
							</div>
						{/if}
						<Button href="/admin/artworks/{art.id}" variant="icon" size="sm" ariaLabel="Edit artwork">
							<PencilSimple size={15} />
						</Button>
					</div>
			</div>
		{/each}
	</div>

	{#if draggedArtwork}
		<div
			class="art-row art-row--floating"
			aria-hidden="true"
			style:left="{floatingLeft}px"
			style:top="{floatingTop}px"
			style:width="{floatingWidth}px"
		>
			<div class="art-row__main">
				<span class="drag-handle drag-handle--active">
					<DotsSixVertical size={18} weight="bold" />
				</span>
				{#if draggedArtwork.images[0]}
					<div class="art-row__thumb">
						<img src={draggedArtwork.images[0].url} alt="" />
					</div>
				{:else}
					<div class="art-row__thumb art-row__thumb--empty">
						<Images size={24} weight="duotone" />
					</div>
				{/if}
				<div class="art-row__info">
					<div class="art-row__title-line">
						<span class="order-num order-num--active">
							#{artworks.findIndex((a) => a.id === draggedArtwork?.id) + 1}
						</span>
						<strong class={[isUntitledArtwork(draggedArtwork) && 'title--untitled']}>
							{isUntitledArtwork(draggedArtwork) ? 'Untitled' : draggedArtwork.title_en}
						</strong>
					</div>
					<span>{draggedArtwork.medium_en || 'Untitled medium'}{draggedArtwork.year ? ` · ${draggedArtwork.year}` : ''}</span>
				</div>
			</div>
		</div>
	{/if}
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

<Modal
	bind:open={previewOpen}
	size="lg"
	title={previewArtwork ? (isUntitledArtwork(previewArtwork) ? 'Untitled' : previewArtwork.title_en) : 'Artwork Preview'}
	subtitle={previewSubtitle}
	onclose={handlePreviewClosed}
>
	{#if activePreviewImage}
		<div class="preview-stage">
			{#if previewImages.length > 1}
				<button
					type="button"
					class="preview-nav preview-nav--prev"
					aria-label="Previous image"
					onclick={prevPreviewImage}
				>
					<CaretLeft size={20} weight="bold" />
				</button>
			{/if}

			<img
				class="preview-stage__img"
				src={activePreviewImage.url}
				alt={activePreviewImage.alt || previewArtwork?.title_en || 'Artwork preview'}
			/>

			{#if previewImages.length > 1}
				<button
					type="button"
					class="preview-nav preview-nav--next"
					aria-label="Next image"
					onclick={nextPreviewImage}
				>
					<CaretRight size={20} weight="bold" />
				</button>
			{/if}
		</div>

		{#if previewImages.length > 1}
			<div class="preview-strip" role="listbox" aria-label="Artwork images">
				{#each previewImages as img, idx (img.url)}
					<button
						type="button"
						role="option"
						aria-selected={idx === previewIndex}
						aria-label="View image {idx + 1} of {previewImages.length}"
						class={['preview-thumb', idx === previewIndex && 'preview-thumb--active']}
						onclick={() => (previewIndex = idx)}
					>
						<img src={img.url} alt="" />
					</button>
				{/each}
			</div>
		{/if}
	{/if}

	{#snippet footer()}
		<div class="preview-footer-meta">
			{#if activePreviewImage?.width && activePreviewImage?.height}
				<span>{activePreviewImage.width} × {activePreviewImage.height}px</span>
			{/if}
		</div>
		<div class="preview-footer-actions">
			{#if previewArtwork}
				<Button href="/admin/artworks/{previewArtwork.id}" variant="secondary" size="sm">
					<PencilSimple size={15} />
					<span>Edit Artwork</span>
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

	.art-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.art-row {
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
		transition:
			border-color var(--duration-fast) var(--ease-out),
			opacity var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-default);
		}
	}

	@media (min-width: 640px) {
		.art-row {
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 1rem;
		}
	}

	.art-row--ghost {
		background-color: rgba(250, 179, 4, 0.05);
		border: 1.5px dashed rgba(250, 179, 4, 0.5);
		touch-action: none;
	}

	.art-row--ghost > .art-row__main,
	.art-row--ghost > .art-row__actions {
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

	.art-row--floating {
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

	.drag-handle--active {
		color: var(--color-primary);
	}

	.order-num--active {
		background-color: var(--color-primary-soft);
		border-color: rgba(250, 179, 4, 0.35);
		color: var(--color-primary);
	}

	.art-row__main {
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

	.art-row__title-line {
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

	.art-row__thumb {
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
		.art-row__thumb {
			width: 108px;
			height: 108px;
		}
	}

	.art-row__thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform var(--duration-fast) var(--ease-out);
	}

	.art-row__thumb--interactive {
		cursor: zoom-in;

		&:hover {
			border-color: var(--color-primary);
		}

		&:hover img {
			transform: scale(1.04);
		}

		&:hover .thumb-zoom,
		&:focus-visible .thumb-zoom {
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.art-row__thumb--interactive:hover img {
			transform: none;
		}
	}

	.art-row__thumb--empty {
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

	.thumb-multi {
		position: absolute;
		top: 6px;
		right: 6px;
		display: inline-flex;
		align-items: center;
		gap: 0.22rem;
		padding: 0.16rem 0.42rem;
		border-radius: var(--radius-pill);
		background-color: rgba(18, 18, 18, 0.82);
		backdrop-filter: blur(6px);
		border: 1px solid rgba(255, 255, 255, 0.16);
		color: #ffffff;
		font-size: 11px;
		font-weight: 600;
		line-height: 1.2;
	}

	.art-row__info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		padding: 0.25rem 0;
	}

	.art-row__info strong {
		font-size: var(--text-base);
		color: var(--text-primary);
		transition: color var(--duration-fast) var(--ease-out);
	}

	.art-row__info strong.title--untitled {
		font-style: italic;
		font-weight: 500;
		color: var(--text-muted);
	}

	.art-row__info:hover strong {
		color: var(--color-primary);
	}

	.art-row__info > span {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.badges {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
		margin-top: 0.2rem;
	}

	.art-row__actions {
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
		.art-row__actions {
			justify-content: flex-end;
			padding-top: 0;
			border-top: none;
		}
	}

	.preview-stage {
		position: relative;
		width: 100%;
		min-height: 260px;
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

	.preview-stage__img {
		max-width: 100%;
		max-height: calc(60dvh - 1.5rem);
		width: auto;
		height: auto;
		object-fit: contain;
		border-radius: var(--radius-xs);
	}

	.preview-nav {
		position: absolute;
		top: 50%;
		transform: translateY(-50%);
		z-index: 2;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-pill);
		background-color: rgba(30, 30, 30, 0.88);
		backdrop-filter: blur(8px);
		border: 1px solid var(--border-default);
		color: var(--text-primary);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
			border-color: var(--color-primary);
		}
	}

	.preview-nav--prev {
		left: 0.75rem;
	}

	.preview-nav--next {
		right: 0.75rem;
	}

	.preview-strip {
		display: flex;
		gap: 0.55rem;
		overflow-x: auto;
		padding: 0.15rem 0.1rem;
	}

	.preview-thumb {
		width: 64px;
		height: 64px;
		border-radius: var(--radius-xs);
		overflow: hidden;
		border: 2px solid transparent;
		background-color: var(--bg-input);
		flex-shrink: 0;
		opacity: 0.6;
		padding: 0;
		transition:
			opacity var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);

		&:hover {
			opacity: 1;
		}
	}

	.preview-thumb--active {
		opacity: 1;
		border-color: var(--color-primary);
	}

	.preview-thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.preview-footer-meta {
		font-size: var(--text-xs);
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}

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
		.art-list {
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
