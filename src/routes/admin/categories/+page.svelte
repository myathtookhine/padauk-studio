<script lang="ts">
	import Plus from 'phosphor-svelte/lib/Plus';
	import Trash from 'phosphor-svelte/lib/Trash';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import Tag from 'phosphor-svelte/lib/Tag';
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
	let sortOrder = $state('0');
	let touchedName = $state(false);
	let submitted = $state(false);
	let saving = $state(false);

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
		sortOrder = String(items.length);
		touchedName = false;
		submitted = false;
		modalOpen = true;
	}

	function openEditModal(cat: Category) {
		editingCategory = cat;
		nameEn = cat.name_en;
		nameMy = cat.name_my;
		sortOrder = String(cat.sort_order ?? 0);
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
			sort_order: Number(sortOrder) || 0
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
</script>

<section class="section-head">
	<div>
		<h1>Categories</h1>
		<p>Organize artworks into filter tabs on the Home gallery. Categories linked to artworks cannot be deleted.</p>
	</div>
	<Button variant="primary" size="sm" onclick={openCreateModal}>
		<Plus size={16} weight="bold" />
		<span>Add Category</span>
	</Button>
</section>

{#if loading}
	<div class="skeleton-list">
		<Skeleton height="4.25rem" radius="var(--radius-md)" />
		<Skeleton height="4.25rem" radius="var(--radius-md)" />
		<Skeleton height="4.25rem" radius="var(--radius-md)" />
	</div>
{:else if items.length > 0}
	<ul class="item-list">
		{#each items as cat (cat.id)}
			<li class="item-row">
				<div class="item-row__meta">
					<div class="item-row__title">
						<strong>{cat.name_en}</strong>
						<Badge tone={(usageMap[cat.id] ?? 0) > 0 ? 'primary' : 'neutral'}>
							{usageMap[cat.id] ?? 0} {(usageMap[cat.id] ?? 0) === 1 ? 'artwork' : 'artworks'}
						</Badge>
						{#if !cat.name_my?.trim()}
							<Badge tone="warning">No MM</Badge>
						{/if}
					</div>
					{#if cat.name_my}
						<span>{cat.name_my}</span>
					{/if}
					<small>/{cat.slug} · order {cat.sort_order}</small>
				</div>
				<div class="item-row__actions">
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
			</li>
		{/each}
	</ul>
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
		<Input
			label="Sort Order"
			type="number"
			bind:value={sortOrder}
			placeholder="0"
			hint="Lower appears first"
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
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		padding: 0.9rem 1.1rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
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

	.item-row__meta span {
		font-size: var(--text-sm);
		color: var(--text-secondary);
	}

	.item-row__meta small {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.item-row__actions {
		display: flex;
		gap: 0.65rem;
		flex-shrink: 0;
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
</style>
