<script lang="ts">
	import { tick } from 'svelte';
	import Plus from 'phosphor-svelte/lib/Plus';
	import Trash from 'phosphor-svelte/lib/Trash';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import UploadSimple from 'phosphor-svelte/lib/UploadSimple';
	import Images from 'phosphor-svelte/lib/Images';
	import X from 'phosphor-svelte/lib/X';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Textarea from '$components/ui/Textarea.svelte';
	import Select from '$components/ui/Select.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { getSupabase } from '$lib/supabase';
	import { removeStudioMedia, uploadStudioImage } from '$lib/utils/image';
	import { createUniqueSlug } from '$lib/utils/slug';
	import { toast } from '$lib/stores/toast.svelte';
	import type { Artwork, ArtworkImage, Category } from '$types/studio';

	let artworks = $state<Artwork[]>([]);
	let categories = $state<Category[]>([]);
	let showForm = $state(false);
	let editingId = $state<string | null>(null);

	let titleEn = $state('');
	let titleMy = $state('');
	let mediumEn = $state('');
	let mediumMy = $state('');
	let dimensions = $state('');
	let year = $state(String(new Date().getFullYear()));
	let categoryId = $state('');
	let descriptionEn = $state('');
	let descriptionMy = $state('');
	let featured = $state(false);
	let status = $state<'published' | 'draft'>('published');
	let images = $state<ArtworkImage[]>([]);
	let formMedia: string[] = [];

	let uploading = $state(false);
	let saving = $state(false);
	let editorEl = $state<HTMLFormElement | null>(null);

	$effect(() => {
		loadData();
	});

	async function loadData() {
		const supabase = getSupabase();
		if (!supabase) return;

		const [artRes, catRes] = await Promise.all([
			supabase.from('artworks').select('*').order('sort_order').order('created_at', { ascending: false }),
			supabase.from('categories').select('*').order('sort_order')
		]);

		artworks = (artRes.data as Artwork[]) ?? [];
		categories = (catRes.data as Category[]) ?? [];
	}

	async function focusEditor() {
		await tick();
		editorEl?.scrollIntoView({ block: 'nearest' });
		editorEl?.querySelector<HTMLInputElement>('input[required]')?.focus();
	}

	async function closeForm() {
		const returnId = editingId;
		showForm = false;
		editingId = null;
		if (returnId) {
			await tick();
			document
				.querySelector<HTMLButtonElement>(`[data-row-id="${returnId}"] button[aria-label="Edit artwork"]`)
				?.focus();
		}
	}

	function openNew() {
		editingId = null;
		titleEn = '';
		titleMy = '';
		mediumEn = '';
		mediumMy = '';
		dimensions = '';
		year = String(new Date().getFullYear());
		categoryId = categories[0]?.id ?? '';
		descriptionEn = '';
		descriptionMy = '';
		featured = false;
		status = 'published';
		images = [];
		formMedia = [];
		showForm = true;
		focusEditor();
	}

	function openEdit(art: Artwork) {
		editingId = art.id;
		titleEn = art.title_en;
		titleMy = art.title_my;
		mediumEn = art.medium_en;
		mediumMy = art.medium_my;
		dimensions = art.dimensions;
		year = art.year ? String(art.year) : '';
		categoryId = art.category_id ?? '';
		descriptionEn = art.description_en;
		descriptionMy = art.description_my;
		featured = art.featured;
		status = art.status;
		images = [...(art.images ?? [])];
		formMedia = images.map((img) => img.url);
		showForm = true;
		focusEditor();
	}

	async function handleFileSelect(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const files = input.files;
		if (!files || files.length === 0) return;

		uploading = true;
		try {
			for (const file of Array.from(files)) {
				const uploaded = await uploadStudioImage(file, 'artworks');
				images = [...images, uploaded];
				formMedia.push(uploaded.url);
			}
			toast.success('Images compressed (WebP) & uploaded');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Upload failed');
		} finally {
			uploading = false;
			input.value = '';
		}
	}

	function removeImage(index: number) {
		images = images.filter((_, idx) => idx !== index);
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		const supabase = getSupabase();
		if (!supabase) {
			toast.error('Connect Supabase in .env first.');
			return;
		}
		if (!titleEn.trim()) return;

		saving = true;
		const targetId = editingId;
		const ownedMedia = [...formMedia];
		const payload = {
			category_id: categoryId || null,
			title_en: titleEn.trim(),
			title_my: titleMy.trim(),
			medium_en: mediumEn.trim(),
			medium_my: mediumMy.trim(),
			dimensions: dimensions.trim(),
			year: year ? Number(year) : null,
			description_en: descriptionEn.trim(),
			description_my: descriptionMy.trim(),
			images,
			featured,
			status,
			updated_at: new Date().toISOString()
		};

		let slug = '';
		if (!targetId) {
			try {
				slug = await createUniqueSlug('artworks', titleEn);
			} catch (err) {
				saving = false;
				toast.error(err instanceof Error ? err.message : 'Could not create slug');
				return;
			}
		}

		const { error } = targetId
			? await supabase.from('artworks').update(payload).eq('id', targetId)
			: await supabase.from('artworks').insert({ ...payload, slug });

		saving = false;
		if (error) {
			toast.error(error.message);
			return;
		}

		toast.success(targetId ? 'Artwork updated' : 'Artwork published');
		showForm = false;
		const kept = new Set(payload.images.map((img) => img.url));
		if (!(await removeStudioMedia(ownedMedia.filter((url) => !kept.has(url))))) {
			toast.error('Saved, but removed images could not be deleted from storage.');
		}
		await loadData();
	}

	async function deleteArtwork(art: Artwork) {
		if (!confirm(`Delete "${art.title_en}" and its images? This cannot be undone.`)) return;
		const id = art.id;
		const supabase = getSupabase();
		if (!supabase) return;
		const { data, error } = await supabase.from('artworks').delete().eq('id', id).select('id');
		if (error || !data?.length) {
			toast.error(error?.message ?? 'Artwork was not deleted. Check that this account is the studio owner.');
			return;
		}
		toast.success('Artwork deleted');
		if (editingId === id) showForm = false;
		if (!(await removeStudioMedia((art.images ?? []).map((img) => img.url)))) {
			toast.error('Artwork deleted, but its images could not be deleted from storage.');
		}
		await loadData();
	}
</script>

<section class="section-head">
	<div>
		<h1>Artworks</h1>
		<p>Upload paintings with automatic WebP compression and aspect-ratio tracking.</p>
	</div>
	<Button variant="primary" size="sm" onclick={openNew}>
		<Plus size={16} weight="bold" />
		<span>Add Artwork</span>
	</Button>
</section>

{#snippet editor()}
	<form class="form-card" bind:this={editorEl} onsubmit={handleSubmit}>
		<div class="form-card__head">
			<h2>{editingId ? 'Edit Artwork' : 'New Artwork'}</h2>
			<Button variant="icon" size="sm" ariaLabel="Close form" onclick={closeForm}>
				<X size={16} weight="bold" />
			</Button>
		</div>

		<div class="upload-box">
			<label class="upload-trigger">
				<UploadSimple size={20} />
				<span>{uploading ? 'Compressing to WebP & uploading...' : 'Upload Artwork Images (auto WebP)'}</span>
				<input type="file" accept="image/*" multiple disabled={uploading} onchange={handleFileSelect} />
			</label>

			{#if images.length > 0}
				<div class="thumb-grid">
					{#each images as img, i (img.url)}
						<div class="thumb">
							<img src={img.url} alt="" />
							<span class="thumb__dim">{img.width}×{img.height}</span>
							<button
								type="button"
								class="thumb__remove"
								aria-label="Remove image"
								onclick={() => removeImage(i)}
							>
								<span class="thumb__remove-dot" aria-hidden="true">
									<X size={12} weight="bold" />
								</span>
							</button>
						</div>
					{/each}
				</div>
			{/if}
		</div>

		<div class="grid-2">
			<Input label="Title (EN)" bind:value={titleEn} placeholder="Golden Rain" required />
			<Input label="Title (MM)" bind:value={titleMy} placeholder="ပိတောက်မိုး" />
			<Input label="Medium (EN)" bind:value={mediumEn} placeholder="Acrylic on canvas" />
			<Input label="Medium (MM)" bind:value={mediumMy} placeholder="ကင်းဗတ်ပေါ် အခရိုင်းလစ်" />
			<Input label="Dimensions" bind:value={dimensions} placeholder="24 × 36 in" />
			<Input label="Year" type="number" bind:value={year} placeholder="2026" />
			<Select
				label="Category"
				bind:value={categoryId}
				placeholder="Select category"
				options={categories.map((c) => ({ value: c.id, label: c.name_en }))}
			/>
			<Select
				label="Status"
				bind:value={status}
				options={[
					{ value: 'published', label: 'Published' },
					{ value: 'draft', label: 'Draft' }
				]}
			/>
		</div>

		<Textarea label="Story / Notes (EN)" bind:value={descriptionEn} rows={3} maxlength={600} showCount />
		<Textarea label="Story / Notes (MM)" bind:value={descriptionMy} rows={3} maxlength={600} showCount />

		<label class="checkbox-row">
			<input type="checkbox" bind:checked={featured} />
			<span>Show in <strong>Featured</strong> tab</span>
		</label>

		<div class="form-actions">
			<Button type="submit" variant="primary" loading={saving}>
				{editingId ? 'Save Changes' : 'Publish Artwork'}
			</Button>
			<Button variant="ghost" onclick={closeForm}>Cancel</Button>
		</div>
	</form>
{/snippet}

{#if showForm && !editingId}
	{@render editor()}
{/if}

{#if artworks.length > 0}
	<div class="art-list">
		{#each artworks as art (art.id)}
			{#if showForm && editingId === art.id}
				{@render editor()}
			{:else}
				<div class="art-row" data-row-id={art.id}>
					<div class="art-row__thumb">
						{#if art.images[0]}
							<img src={art.images[0].url} alt={art.title_en} />
						{/if}
					</div>
					<div class="art-row__info">
						<strong>{art.title_en}</strong>
						<span>{art.medium_en || 'Untitled medium'}{art.year ? ` · ${art.year}` : ''}</span>
						<div class="badges">
							<span class={['badge', art.status === 'published' ? 'badge--live' : 'badge--draft']}>
								{art.status === 'published' ? 'Published' : 'Draft'}
							</span>
							{#if art.featured}
								<span class="badge badge--gold">Featured</span>
							{/if}
							<span class="badge">{art.images.length} img</span>
						</div>
					</div>
					<div class="art-row__actions">
						<Button variant="icon" size="sm" ariaLabel="Edit artwork" onclick={() => openEdit(art)}>
							<PencilSimple size={15} />
						</Button>
						<Button variant="icon" size="sm" ariaLabel="Delete artwork" onclick={() => deleteArtwork(art)}>
							<Trash size={15} />
						</Button>
					</div>
				</div>
			{/if}
		{/each}
	</div>
{:else if !showForm}
	<EmptyState title="No artworks uploaded yet" subtitle="Upload your first painting to start building your gallery.">
		{#snippet icon()}
			<Images size={26} weight="duotone" />
		{/snippet}
		{#snippet action()}
			<Button variant="primary" onclick={openNew}>Add First Artwork</Button>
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

	.form-card {
		padding: 1.35rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 2px solid var(--color-primary);
		display: flex;
		flex-direction: column;
		gap: 1.15rem;
	}

	.form-card__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.form-card__head h2 {
		font-size: var(--text-lg);
	}

	.upload-box {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}

	.upload-trigger {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.6rem;
		padding: 1.15rem;
		border-radius: var(--radius-md);
		border: 1px dashed var(--border-strong);
		background-color: var(--bg-base);
		color: var(--text-secondary);
		font-size: var(--text-sm);
		font-weight: 500;
		cursor: pointer;

		&:hover {
			border-color: var(--color-primary);
			color: var(--color-primary);
		}
	}

	.upload-trigger input {
		display: none;
	}

	.thumb-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
	}

	.thumb {
		position: relative;
		width: 84px;
		height: 84px;
		border-radius: var(--radius-sm);
		overflow: hidden;
		background-color: var(--bg-elevated);
	}

	.thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.thumb__dim {
		position: absolute;
		left: 4px;
		bottom: 4px;
		padding: 1px 5px;
		border-radius: 4px;
		background-color: rgba(0, 0, 0, 0.72);
		font-size: 10px;
		color: #fff;
	}

	.thumb__remove {
		position: absolute;
		top: 0;
		right: 0;
		width: 44px;
		height: 44px;
		padding: 4px;
		background-color: transparent;
		display: inline-flex;
		align-items: flex-start;
		justify-content: flex-end;
	}

	.thumb__remove-dot {
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background-color: rgba(0, 0, 0, 0.75);
		color: #fff;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.grid-2 {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 0.9rem;
	}

	.checkbox-row {
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		font-size: var(--text-sm);
		color: var(--text-secondary);
		cursor: pointer;
	}

	.checkbox-row input {
		accent-color: var(--color-primary);
		width: 16px;
		height: 16px;
	}

	.form-actions {
		display: flex;
		gap: 0.75rem;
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

	.badge {
		font-size: 11px;
		padding: 0.1rem 0.45rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-elevated);
		color: var(--text-secondary);
	}

	.badge--live {
		background-color: var(--color-success-soft);
		color: var(--color-success);
	}

	.badge--draft {
		background-color: transparent;
		border: 1px dashed var(--text-muted);
		color: var(--text-secondary);
	}

	.badge--gold {
		background-color: var(--color-primary-soft);
		color: var(--color-primary);
	}

	.art-row__actions {
		display: flex;
		gap: 0.65rem;
	}
</style>
