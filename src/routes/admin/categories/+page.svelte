<script lang="ts">
	import { flip } from 'svelte/animate';
	import Plus from 'phosphor-svelte/lib/Plus';
	import Trash from 'phosphor-svelte/lib/Trash';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import Tag from 'phosphor-svelte/lib/Tag';
	import ArrowUp from 'phosphor-svelte/lib/ArrowUp';
	import ArrowDown from 'phosphor-svelte/lib/ArrowDown';
	import ArrowLineUp from 'phosphor-svelte/lib/ArrowLineUp';
	import DotsSixVertical from 'phosphor-svelte/lib/DotsSixVertical';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Modal from '$components/ui/Modal.svelte';
	import Badge from '$components/ui/Badge.svelte';
	import Alert from '$components/ui/Alert.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { getSupabase } from '$lib/supabase';
	import { createUniqueSlug } from '$lib/utils/slug';
	import { getArtworkCategoryIds } from '$lib/utils/artwork';
	import { toast } from '$lib/stores/toast.svelte';
	import { confirmDialog } from '$lib/stores/confirm.svelte';
	import type { Artwork, Category } from '$types/studio';

	let items = $state<Category[]>([]);
	let usageMap = $state<Record<string, number>>({});
	let loading = $state(true);
	let modalOpen = $state(false);
	let editingCategory = $state<Category | null>(null);

	let nameEn = $state('');
	let nameMy = $state('');
	let touchedName = $state(false);
	let submitted = $state(false);
	let saving = $state(false);
	let reordering = $state(false);

	let listEl = $state<HTMLUListElement | null>(null);
	let draggedId = $state<string | null>(null);
	let draggedItem = $state<Category | null>(null);
	let floatingLeft = $state(0);
	let floatingTop = $state(0);
	let floatingWidth = $state(0);
	let floatingHeight = $state(0);

	let dragStartList: Category[] = [];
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

	const nameError = $derived(
		(touchedName || submitted) && !nameEn.trim() ? 'English category name is required.' : ''
	);
	const nameState = $derived(
		nameError ? 'danger' : touchedName && nameEn.trim() ? 'success' : 'default'
	);
	const editingUsageCount = $derived(
		editingCategory ? (usageMap[editingCategory.id] ?? 0) : 0
	);

	$effect(() => {
		loadCategories();
	});

	async function loadCategories() {
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}
		loading = true;
		const [catRes, artRes] = await Promise.all([
			supabase.from('categories').select('*').order('sort_order', { ascending: true }),
			supabase.from('artworks').select('id, category_id, category_ids')
		]);
		loading = false;
		if (catRes.error) {
			toast.error(catRes.error.message);
			return;
		}
		items = (catRes.data as Category[]) ?? [];

		const counts: Record<string, number> = {};
		for (const art of (artRes.data as Pick<Artwork, 'id' | 'category_id' | 'category_ids'>[]) ?? []) {
			for (const catId of getArtworkCategoryIds(art)) {
				counts[catId] = (counts[catId] ?? 0) + 1;
			}
		}
		usageMap = counts;
	}

	function openCreateModal() {
		editingCategory = null;
		nameEn = '';
		nameMy = '';
		touchedName = false;
		submitted = false;
		modalOpen = true;
	}

	function openEditModal(cat: Category) {
		editingCategory = cat;
		nameEn = cat.name_en;
		nameMy = cat.name_my;
		touchedName = false;
		submitted = false;
		modalOpen = true;
	}

	function closeModal() {
		modalOpen = false;
		editingCategory = null;
		touchedName = false;
		submitted = false;
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		submitted = true;

		if (!nameEn.trim()) {
			toast.warning('Please enter an English category name.');
			return;
		}

		const supabase = getSupabase();
		if (!supabase) {
			toast.error('Connect Supabase in .env first.');
			return;
		}

		saving = true;
		const targetId = editingCategory?.id ?? null;
		const payload = {
			name_en: nameEn.trim(),
			name_my: nameMy.trim(),
			sort_order: targetId ? (editingCategory?.sort_order ?? 0) : items.length
		};

		let slug = '';
		if (!targetId) {
			try {
				slug = await createUniqueSlug('categories', nameEn);
			} catch (err) {
				saving = false;
				toast.error(err instanceof Error ? err.message : 'Could not create slug');
				return;
			}
		}

		const { error } = targetId
			? await supabase.from('categories').update(payload).eq('id', targetId)
			: await supabase.from('categories').insert({ ...payload, slug });

		saving = false;
		if (error) {
			toast.error(error.message);
			return;
		}

		toast.success(targetId ? 'Category updated' : 'Category created');
		closeModal();
		await loadCategories();
	}

	async function removeCategory(cat: Category) {
		const supabase = getSupabase();
		if (!supabase) return;

		// Live-verify no artwork (published or draft) is still linked to this category
		const { data: allArtworks, error: checkError } = await supabase
			.from('artworks')
			.select('id, category_id, category_ids');
		if (checkError) {
			toast.error(checkError.message);
			return;
		}
		const linkedCount = (
			(allArtworks as Pick<Artwork, 'id' | 'category_id' | 'category_ids'>[]) ?? []
		).filter((art) => getArtworkCategoryIds(art).includes(cat.id)).length;

		if (linkedCount > 0) {
			usageMap = { ...usageMap, [cat.id]: linkedCount };
			toast.warning(
				`Cannot delete "${cat.name_en}" — it is linked to ${linkedCount} artwork${linkedCount === 1 ? '' : 's'}. Remove it from those artworks first.`
			);
			return;
		}

		const confirmed = await confirmDialog.ask({
			title: 'Delete category?',
			message: `Delete "${cat.name_en}"? This category has no linked artworks.`,
			confirmText: 'Delete category',
			tone: 'danger'
		});
		if (!confirmed) return;

		const { data, error } = await supabase.from('categories').delete().eq('id', cat.id).select('id');
		if (error || !data?.length) {
			toast.error(
				error?.message ?? 'Category was not deleted. Check that this account is the studio owner.'
			);
			return;
		}
		toast.success('Category deleted');
		if (editingCategory?.id === cat.id) closeModal();
		await loadCategories();
	}

	async function persistOrder(
		nextList: Category[],
		successMessage: string,
		previousList: Category[] = items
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
						.from('categories')
						.update({ sort_order: item.sort_order })
						.eq('id', item.id)
						.select('id')
				)
			);

			const failed = results.find((res) => res.error || !res.data?.length);
			if (failed) {
				items = previous;
				toast.error(failed.error?.message ?? 'Could not save category order.');
				return;
			}

			toast.success(successMessage);
		} catch (err) {
			items = previous;
			toast.error(err instanceof Error ? err.message : 'Could not save category order.');
		} finally {
			reordering = false;
		}
	}

	function moveCategory(fromIndex: number, toIndex: number, message = 'Category order updated') {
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

		const currentIdx = items.findIndex((c) => c.id === draggedId);
		if (currentIdx < 0) return;

		const rows = Array.from(listEl.querySelectorAll<HTMLElement>('[data-cat-id]'));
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
		const idx = items.findIndex((c) => c.id === id);
		if (idx < 0 || !listEl) return;

		const rowEl = listEl.querySelector<HTMLElement>(`[data-cat-id="${id}"]`);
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
				persistOrder(items, 'Category order updated', previous);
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
		<h1>Categories</h1>
		<p>Hold and drag or use the arrows to order gallery filter tabs. Categories linked to artworks cannot be deleted.</p>
	</div>
	<div class="section-head__desktop-action">
		<Button variant="primary" size="sm" onclick={openCreateModal}>
			<Plus size={16} weight="bold" />
			<span>Add Category</span>
		</Button>
	</div>
</section>

<button
	type="button"
	class="admin-fab"
	aria-label="Add Category"
	title="Add Category"
	onclick={openCreateModal}
>
	<Plus size={24} weight="bold" />
</button>

{#if loading}
	<div class="skeleton-list">
		<Skeleton height="4.25rem" radius="var(--radius-md)" />
		<Skeleton height="4.25rem" radius="var(--radius-md)" />
		<Skeleton height="4.25rem" radius="var(--radius-md)" />
	</div>
{:else if items.length > 0}
	<ul class="item-list" bind:this={listEl}>
		{#each items as cat, idx (cat.id)}
			<li
				animate:flip={{ duration: 180 }}
				class={['item-row', draggedId === cat.id && 'item-row--ghost']}
				data-cat-id={cat.id}
				style:min-height={draggedId === cat.id ? `${floatingHeight}px` : undefined}
				onpointerdown={(e) => startRowPointerDown(e, cat.id)}
				onclickcapture={handleRowClickCapture}
				oncontextmenu={(e) => {
					if (draggedId || pendingDragId) e.preventDefault();
				}}
			>
				{#if draggedId === cat.id}
					<div class="ghost-slot" aria-hidden="true">
						<span class="ghost-slot__badge">#{idx + 1}</span>
						<span>Drop here</span>
					</div>
				{/if}
				<div class="item-row__main">
						{#if items.length > 1}
							<span
								class="drag-handle"
								title="Hold and drag to reorder"
								aria-hidden="true"
								onpointerdown={(e) => startHandlePointerDown(e, cat.id)}
							>
								<DotsSixVertical size={18} weight="bold" />
							</span>
						{/if}

						<div class="item-row__meta">
							<div class="item-row__title">
								<span class="order-num">#{idx + 1}</span>
								<strong>{cat.name_en}</strong>
								<Badge tone={(usageMap[cat.id] ?? 0) > 0 ? 'primary' : 'neutral'}>
									{usageMap[cat.id] ?? 0} {(usageMap[cat.id] ?? 0) === 1 ? 'artwork' : 'artworks'}
								</Badge>
								{#if !cat.name_my?.trim()}
									<Badge tone="warning">No MM</Badge>
								{/if}
							</div>
						</div>
					</div>

					<div class="item-row__actions">
						{#if items.length > 1}
							<div class="order-group" role="group" aria-label="Reorder {cat.name_en}">
								<Button
									variant="icon"
									size="sm"
									disabled={idx === 0 || reordering}
									ariaLabel="Move category first"
									onclick={() => moveCategory(idx, 0, 'Moved category to first')}
								>
									<ArrowLineUp size={15} weight="bold" />
								</Button>
								<Button
									variant="icon"
									size="sm"
									disabled={idx === 0 || reordering}
									ariaLabel="Move up"
									onclick={() => moveCategory(idx, idx - 1)}
								>
									<ArrowUp size={15} weight="bold" />
								</Button>
								<Button
									variant="icon"
									size="sm"
									disabled={idx === items.length - 1 || reordering}
									ariaLabel="Move down"
									onclick={() => moveCategory(idx, idx + 1)}
								>
									<ArrowDown size={15} weight="bold" />
								</Button>
							</div>
						{/if}
						<div class="edit-group">
							<Button variant="icon" size="sm" ariaLabel="Edit category" onclick={() => openEditModal(cat)}>
								<PencilSimple size={15} />
							</Button>
							<Button
								variant="icon"
								size="sm"
								disabled={(usageMap[cat.id] ?? 0) > 0}
								ariaLabel={(usageMap[cat.id] ?? 0) > 0
									? `Cannot delete ${cat.name_en} while linked to artworks`
									: 'Delete category'}
								onclick={() => removeCategory(cat)}
							>
								<Trash size={15} />
							</Button>
						</div>
					</div>
			</li>
		{/each}
	</ul>

	{#if draggedItem}
		<div
			class="item-row item-row--floating"
			aria-hidden="true"
			style:left="{floatingLeft}px"
			style:top="{floatingTop}px"
			style:width="{floatingWidth}px"
		>
			<div class="item-row__main">
				<span class="drag-handle drag-handle--active">
					<DotsSixVertical size={18} weight="bold" />
				</span>
				<div class="item-row__meta">
					<div class="item-row__title">
						<span class="order-num order-num--active">
							#{items.findIndex((c) => c.id === draggedItem?.id) + 1}
						</span>
						<strong>{draggedItem.name_en}</strong>
					</div>
				</div>
			</div>
		</div>
	{/if}
{:else}
	<EmptyState title="No categories yet" subtitle="Create your first artwork category to add gallery filter tabs.">
		{#snippet icon()}
			<Tag size={24} weight="duotone" />
		{/snippet}
		{#snippet action()}
			<Button variant="primary" size="sm" onclick={openCreateModal}>
				<Plus size={16} weight="bold" />
				<span>Add Category</span>
			</Button>
		{/snippet}
	</EmptyState>
{/if}

<Modal
	bind:open={modalOpen}
	size="sm"
	title={editingCategory ? 'Edit Category' : 'Add Category'}
	subtitle={editingCategory ? `Slug: /${editingCategory.slug}` : 'Creates a new gallery filter tab.'}
>
	<form id="category-modal-form" class="modal-form" novalidate onsubmit={handleSubmit}>
		<Input
			label="Name (EN)"
			bind:value={nameEn}
			placeholder="Oil Paintings"
			required
			state={nameState}
			message={nameError || (nameState === 'success' ? 'Looks good' : '')}
			onblur={() => (touchedName = true)}
		/>
		<Input
			label="Name (MM)"
			bind:value={nameMy}
			placeholder="ဆီဆေးပန်းချီ"
			hint="Optional Myanmar label"
		/>

		{#if editingCategory && editingUsageCount > 0}
			<Alert tone="info">
				Linked to <strong>{editingUsageCount}</strong> {editingUsageCount === 1 ? 'artwork' : 'artworks'}.
				Remove this category from those artworks before deleting it.
			</Alert>
		{/if}
	</form>

	{#snippet footer()}
		<div class="modal-footer-left">
			{#if editingCategory}
				<Button
					variant="danger"
					size="sm"
					iconOnly
					disabled={editingUsageCount > 0}
					ariaLabel={editingUsageCount > 0
						? 'Cannot delete while linked to artworks'
						: 'Delete category'}
					onclick={() => editingCategory && removeCategory(editingCategory)}
				>
					<Trash size={15} />
				</Button>
			{/if}
		</div>
		<div class="modal-footer-right">
			<Button variant="ghost" size="sm" onclick={closeModal}>Cancel</Button>
			<Button type="submit" variant="primary" size="sm" loading={saving} onclick={() => {
				const form = document.getElementById('category-modal-form') as HTMLFormElement | null;
				form?.requestSubmit();
			}}>
				{editingCategory ? 'Update Category' : 'Add Category'}
			</Button>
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

	.skeleton-list,
	.item-list {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}

	.item-row {
		position: relative;
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 0.9rem 1rem;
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
		.item-row {
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 1rem;
			padding: 0.9rem 1.1rem;
		}
	}

	.item-row--ghost {
		background-color: rgba(250, 179, 4, 0.05);
		border: 1.5px dashed rgba(250, 179, 4, 0.5);
		touch-action: none;
	}

	.item-row--ghost > .item-row__main,
	.item-row--ghost > .item-row__actions {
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

	.item-row--floating {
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

	.item-row__main {
		display: flex;
		align-items: center;
		gap: 0.7rem;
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

	.item-row__meta {
		display: flex;
		flex-direction: column;
		gap: 0.18rem;
		min-width: 0;
	}

	.item-row__title {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		flex-wrap: wrap;
	}

	.item-row__actions {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		flex-shrink: 0;
		padding-top: 0.65rem;
		border-top: 1px solid var(--border-subtle);
	}

	.order-group,
	.edit-group {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
	}

	@media (min-width: 640px) {
		.item-row__actions {
			justify-content: flex-end;
			padding-top: 0;
			border-top: none;
		}
	}

	.modal-form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.modal-footer-left,
	.modal-footer-right {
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
		.item-list {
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
