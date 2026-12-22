<script lang="ts">
	import { tick } from 'svelte';
	import Trash from 'phosphor-svelte/lib/Trash';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import Tag from 'phosphor-svelte/lib/Tag';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { getSupabase } from '$lib/supabase';
	import { createUniqueSlug } from '$lib/utils/slug';
	import { toast } from '$lib/stores/toast.svelte';
	import type { Category } from '$types/studio';

	let items = $state<Category[]>([]);
	let editingId = $state<string | null>(null);
	let nameEn = $state('');
	let nameMy = $state('');
	let sortOrder = $state('0');
	let saving = $state(false);
	let editorEl = $state<HTMLFormElement | null>(null);

	$effect(() => {
		loadCategories();
	});

	async function loadCategories() {
		const supabase = getSupabase();
		if (!supabase) return;
		const { data, error } = await supabase
			.from('categories')
			.select('*')
			.order('sort_order', { ascending: true });
		if (error) {
			toast.error(error.message);
			return;
		}
		items = (data as Category[]) ?? [];
	}

	async function startEdit(cat: Category) {
		editingId = cat.id;
		nameEn = cat.name_en;
		nameMy = cat.name_my;
		sortOrder = String(cat.sort_order ?? 0);
		await tick();
		editorEl?.scrollIntoView({ block: 'nearest' });
		editorEl?.querySelector<HTMLInputElement>('input[required]')?.focus();
	}

	function resetForm() {
		editingId = null;
		nameEn = '';
		nameMy = '';
		sortOrder = '0';
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		const supabase = getSupabase();
		if (!supabase) {
			toast.error('Connect Supabase in .env first.');
			return;
		}
		if (!nameEn.trim()) return;

		saving = true;
		const targetId = editingId;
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
		resetForm();
		await loadCategories();
	}

	async function removeCategory(cat: Category) {
		if (!confirm(`Delete category "${cat.name_en}"? Its artworks will become uncategorized.`)) return;
		const id = cat.id;
		const supabase = getSupabase();
		if (!supabase) return;
		const { data, error } = await supabase.from('categories').delete().eq('id', id).select('id');
		if (error || !data?.length) {
			toast.error(error?.message ?? 'Category was not deleted. Check that this account is the studio owner.');
			return;
		}
		toast.success('Category deleted');
		if (editingId === id) resetForm();
		await loadCategories();
	}
</script>

<section class="section-head">
	<h1>Categories</h1>
	<p>Organize artworks into filter tabs on the Home gallery.</p>
</section>

<form class="editor-card" bind:this={editorEl} onsubmit={handleSubmit}>
	<div class="editor-grid">
		<Input label="Name (EN)" bind:value={nameEn} placeholder="Oil Paintings" required />
		<Input label="Name (MM)" bind:value={nameMy} placeholder="ဆီဆေးပန်းချီ" />
		<Input label="Sort Order" type="number" bind:value={sortOrder} placeholder="0" />
	</div>

	<div class="editor-actions">
		<Button type="submit" variant="primary" size="sm" loading={saving}>
			{editingId ? 'Update Category' : 'Add Category'}
		</Button>
		{#if editingId}
			<Button variant="ghost" size="sm" onclick={resetForm}>Cancel</Button>
		{/if}
	</div>
</form>

{#if items.length > 0}
	<ul class="item-list">
		{#each items as cat (cat.id)}
			<li class="item-row">
				<div class="item-row__meta">
					<strong>{cat.name_en}</strong>
					{#if cat.name_my}
						<span>{cat.name_my}</span>
					{/if}
					<small>/{cat.slug} · order {cat.sort_order}</small>
				</div>
				<div class="item-row__actions">
					<Button variant="icon" size="sm" ariaLabel="Edit category" onclick={() => startEdit(cat)}>
						<PencilSimple size={15} />
					</Button>
					<Button variant="icon" size="sm" ariaLabel="Delete category" onclick={() => removeCategory(cat)}>
						<Trash size={15} />
					</Button>
				</div>
			</li>
		{/each}
	</ul>
{:else}
	<EmptyState title="No categories yet" subtitle="Create your first artwork category above.">
		{#snippet icon()}
			<Tag size={24} weight="duotone" />
		{/snippet}
	</EmptyState>
{/if}

<style>
	.section-head h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		margin-bottom: 0.25rem;
	}

	.section-head p {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.editor-card {
		padding: 1.25rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.editor-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 0.85rem;
	}

	.editor-actions {
		display: flex;
		gap: 0.6rem;
	}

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
		gap: 0.15rem;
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
		gap: 0.45rem;
	}
</style>
