<script lang="ts">
	import { tick } from 'svelte';
	import Plus from 'phosphor-svelte/lib/Plus';
	import Trash from 'phosphor-svelte/lib/Trash';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import UploadSimple from 'phosphor-svelte/lib/UploadSimple';
	import Flask from 'phosphor-svelte/lib/Flask';
	import X from 'phosphor-svelte/lib/X';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Textarea from '$components/ui/Textarea.svelte';
	import Select from '$components/ui/Select.svelte';
	import Tabs from '$components/ui/Tabs.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { getSupabase } from '$lib/supabase';
	import { uploadLabMedia, removeStudioMedia, isVideoUrl } from '$lib/utils/image';
	import { createUniqueSlug } from '$lib/utils/slug';
	import { toast } from '$lib/stores/toast.svelte';
	import type { LabItem } from '$types/studio';

	let items = $state<LabItem[]>([]);
	let showForm = $state(false);
	let editingId = $state<string | null>(null);
	let langTab = $state<'en' | 'my'>('en');

	let titleEn = $state('');
	let titleMy = $state('');
	let summaryEn = $state('');
	let summaryMy = $state('');
	let coverUrl = $state('');
	let formMedia: string[] = [];
	let liveUrl = $state('');
	let repoUrl = $state('');
	let tagsText = $state('');
	let status = $state<'live' | 'experiment' | 'archived'>('live');
	let uploading = $state(false);
	let saving = $state(false);
	let editorEl = $state<HTMLFormElement | null>(null);

	const editingItem = $derived(editingId ? (items.find((i) => i.id === editingId) ?? null) : null);

	const enEmptyCount = $derived([titleEn, summaryEn].filter((v) => !v.trim()).length);
	const myEmptyCount = $derived([titleMy, summaryMy].filter((v) => !v.trim()).length);

	const langTabs = $derived([
		{ id: 'en', label: enEmptyCount > 0 ? `English (${enEmptyCount} empty)` : 'English' },
		{ id: 'my', label: myEmptyCount > 0 ? `မြန်မာ (${myEmptyCount} empty)` : 'မြန်မာ' }
	]);

	$effect(() => {
		loadLab();
	});

	async function loadLab() {
		const supabase = getSupabase();
		if (!supabase) return;
		const { data } = await supabase
			.from('lab_items')
			.select('*')
			.order('sort_order')
			.order('created_at', { ascending: false });
		items = (data as LabItem[]) ?? [];
	}

	async function focusEditor() {
		await tick();
		editorEl?.scrollIntoView({ block: 'nearest' });
		editorEl?.querySelector<HTMLInputElement>('#lab-title-en')?.focus();
	}

	async function closeForm() {
		const returnId = editingId;
		showForm = false;
		editingId = null;
		if (returnId) {
			await tick();
			document
				.querySelector<HTMLButtonElement>(`[data-row-id="${returnId}"] button[aria-label="Edit"]`)
				?.focus();
		}
	}

	function openNew() {
		editingId = null;
		langTab = 'en';
		titleEn = '';
		titleMy = '';
		summaryEn = '';
		summaryMy = '';
		coverUrl = '';
		formMedia = [];
		liveUrl = '';
		repoUrl = '';
		tagsText = '';
		status = 'live';
		showForm = true;
		focusEditor();
	}

	function openEdit(item: LabItem) {
		editingId = item.id;
		langTab = 'en';
		titleEn = item.title_en;
		titleMy = item.title_my;
		summaryEn = item.summary_en;
		summaryMy = item.summary_my;
		coverUrl = item.cover_url;
		formMedia = item.cover_url ? [item.cover_url] : [];
		liveUrl = item.live_url;
		repoUrl = item.repo_url ?? '';
		tagsText = (item.tags ?? []).join(', ');
		status = item.status;
		showForm = true;
		focusEditor();
	}

	async function handleCoverUpload(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		uploading = true;
		try {
			coverUrl = await uploadLabMedia(file);
			formMedia.push(coverUrl);
			toast.success('Cover media uploaded');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Upload failed');
		} finally {
			uploading = false;
			input.value = '';
		}
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!titleEn.trim()) {
			langTab = 'en';
			await tick();
			editorEl?.querySelector<HTMLInputElement>('#lab-title-en')?.focus();
			toast.error('Please enter an English title.');
			return;
		}
		if (!liveUrl.trim()) {
			editorEl?.querySelector<HTMLInputElement>('#lab-live-url')?.focus();
			toast.error('Please enter a Live URL.');
			return;
		}
		const supabase = getSupabase();
		if (!supabase) {
			toast.error('Connect Supabase in .env first.');
			return;
		}

		saving = true;
		const targetId = editingId;
		const ownedMedia = [...formMedia];
		const payload = {
			title_en: titleEn.trim(),
			title_my: titleMy.trim(),
			summary_en: summaryEn.trim(),
			summary_my: summaryMy.trim(),
			cover_url: coverUrl.trim(),
			live_url: liveUrl.trim(),
			repo_url: repoUrl.trim(),
			tags: tagsText
				.split(',')
				.map((t) => t.trim())
				.filter(Boolean),
			status
		};

		let slug = '';
		if (!targetId) {
			try {
				slug = await createUniqueSlug('lab_items', titleEn);
			} catch (err) {
				saving = false;
				toast.error(err instanceof Error ? err.message : 'Could not create slug');
				return;
			}
		}

		const { error } = targetId
			? await supabase.from('lab_items').update(payload).eq('id', targetId)
			: await supabase.from('lab_items').insert({ ...payload, slug });

		saving = false;
		if (error) {
			toast.error(error.message);
			return;
		}

		toast.success(targetId ? 'Lab item updated' : 'Lab item added');
		showForm = false;
		if (!(await removeStudioMedia(ownedMedia.filter((url) => url !== payload.cover_url)))) {
			toast.error('Saved, but the old cover could not be deleted from storage.');
		}
		await loadLab();
	}

	async function removeItem(item: LabItem) {
		if (!confirm(`Delete "${item.title_en}" and its cover? This cannot be undone.`)) return;
		const id = item.id;
		const supabase = getSupabase();
		if (!supabase) return;
		const { data, error } = await supabase.from('lab_items').delete().eq('id', id).select('id');
		if (error || !data?.length) {
			toast.error(error?.message ?? 'Lab item was not deleted. Check that this account is the studio owner.');
			return;
		}
		toast.success('Lab item deleted');
		if (editingId === id) {
			showForm = false;
			editingId = null;
		}
		if (!(await removeStudioMedia([item.cover_url]))) {
			toast.error('Lab item deleted, but its cover could not be deleted from storage.');
		}
		await loadLab();
	}
</script>

<section class="section-head">
	<div>
		<h1>Lab</h1>
		<p>Showcase external online projects, apps, and experiments.</p>
	</div>
	<Button variant="primary" size="sm" onclick={openNew}>
		<Plus size={16} weight="bold" />
		<span>Add Project</span>
	</Button>
</section>

{#snippet editor()}
	<form class="form-card" bind:this={editorEl} onsubmit={handleSubmit} novalidate>
		<div class="form-card__head">
			<h2>{editingId ? 'Edit Lab Project' : 'New Lab Project'}</h2>
			<Button variant="icon" size="sm" ariaLabel="Close" onclick={closeForm}>
				<X size={16} weight="bold" />
			</Button>
		</div>

		<label class="upload-trigger">
			<UploadSimple size={18} />
			<span>
				{uploading
					? 'Uploading images...'
					: coverUrl
						? 'Replace cover image or video'
						: 'Upload cover image or video'}
			</span>
			<input
				class="sr-only-input"
				type="file"
				accept="image/*,video/mp4,video/webm"
				disabled={uploading}
				onchange={handleCoverUpload}
			/>
		</label>

		{#if coverUrl}
			<div class="cover-preview">
				{#if isVideoUrl(coverUrl)}
					<video src={coverUrl} autoplay muted loop playsinline></video>
				{:else}
					<img src={coverUrl} alt="Lab cover preview" />
				{/if}
			</div>
		{/if}

		<Tabs items={langTabs} bind:active={langTab} variant="underline" />

		{#if langTab === 'en'}
			<div class="lang-fields">
				<Input id="lab-title-en" label="Title" bind:value={titleEn} placeholder="Shader Playground" required />
				<Textarea label="Short Summary" bind:value={summaryEn} rows={2} maxlength={240} showCount />
			</div>
		{:else}
			<div class="lang-fields" lang="my">
				<Input id="lab-title-my" label="ခေါင်းစဉ် (မြန်မာ)" bind:value={titleMy} placeholder="Shader စမ်းသပ်ခန်း" />
				<Textarea label="အကျဉ်းချုပ် (မြန်မာ)" bind:value={summaryMy} rows={2} maxlength={240} showCount />
			</div>
		{/if}

		<div class="grid-2">
			<Input id="lab-live-url" label="Live URL" type="url" bind:value={liveUrl} placeholder="https://..." required />
			<Input label="Repo URL (optional)" type="url" bind:value={repoUrl} placeholder="https://github.com/..." />
			<Input label="Tags (comma-separated)" bind:value={tagsText} placeholder="Three.js, WebGL, App" />
			<Select
				label="Status"
				bind:value={status}
				options={[
					{ value: 'live', label: 'Live' },
					{ value: 'experiment', label: 'Experiment' },
					{ value: 'archived', label: 'Archived' }
				]}
			/>
		</div>

		<div class="form-actions">
			<div class="form-actions__primary">
				<Button type="submit" variant="primary" loading={saving}>
					{editingId ? 'Save Changes' : 'Add to Lab'}
				</Button>
				<Button variant="ghost" onclick={closeForm}>Cancel</Button>
			</div>

			{#if editingItem}
				<Button variant="danger" size="sm" onclick={() => removeItem(editingItem)}>
					<Trash size={15} />
					<span>Delete</span>
				</Button>
			{/if}
		</div>
	</form>
{/snippet}

{#if showForm && !editingId}
	{@render editor()}
{/if}

{#if items.length > 0}
	<div class="list">
		{#each items as item (item.id)}
			{#if showForm && editingId === item.id}
				{@render editor()}
			{:else}
				<div class="row" data-row-id={item.id}>
					<div class="row__info">
						<strong>{item.title_en}</strong>
						<span>{item.live_url}</span>
					</div>
					<div class="row__actions">
						<Button variant="icon" size="sm" ariaLabel="Edit" onclick={() => openEdit(item)}>
							<PencilSimple size={15} />
						</Button>
					</div>
				</div>
			{/if}
		{/each}
	</div>
{:else if !showForm}
	<EmptyState title="No lab projects yet" subtitle="Add links to your standalone web apps and experiments.">
		{#snippet icon()}
			<Flask size={26} weight="duotone" />
		{/snippet}
		{#snippet action()}
			<Button variant="primary" onclick={openNew}>Add First Project</Button>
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
		gap: 1rem;
	}

	.form-card__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.upload-trigger {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.55rem;
		padding: 1rem;
		border-radius: var(--radius-md);
		border: 1px dashed var(--border-strong);
		background-color: var(--bg-base);
		color: var(--text-secondary);
		font-size: var(--text-sm);
		cursor: pointer;

		&:hover {
			border-color: var(--color-primary);
			color: var(--color-primary);
		}

		&:focus-within {
			border-color: var(--color-primary);
			box-shadow: var(--focus-ring);
		}
	}

	.sr-only-input {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	.cover-preview {
		width: 100%;
		max-width: 280px;
		aspect-ratio: 4 / 3;
		border-radius: var(--radius-md);
		overflow: hidden;
		background-color: var(--bg-base);
		border: 1px solid var(--border-subtle);
	}

	.cover-preview img,
	.cover-preview video {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.lang-fields {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}

	.grid-2 {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
		gap: 0.85rem;
	}

	.form-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.form-actions__primary {
		display: flex;
		align-items: center;
		gap: 0.75rem;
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
	}

	.row__info {
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
		min-width: 0;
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
	}
</style>
