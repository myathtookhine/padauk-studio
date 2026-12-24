<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import Trash from 'phosphor-svelte/lib/Trash';
	import UploadSimple from 'phosphor-svelte/lib/UploadSimple';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Textarea from '$components/ui/Textarea.svelte';
	import Select from '$components/ui/Select.svelte';
	import Tabs from '$components/ui/Tabs.svelte';
	import ImageCropModal from '$components/admin/ImageCropModal.svelte';
	import { getSupabase } from '$lib/supabase';
	import { uploadLabMedia, removeStudioMedia, isVideoUrl } from '$lib/utils/image';
	import { createUniqueSlug } from '$lib/utils/slug';
	import { toast } from '$lib/stores/toast.svelte';
	import { confirmDialog } from '$lib/stores/confirm.svelte';
	import type { LabItem } from '$types/studio';

	interface Props {
		item?: LabItem | null;
	}

	let { item = null }: Props = $props();

	let langTab = $state<'en' | 'my'>('en');
	let titleEn = $state('');
	let titleMy = $state('');
	let summaryEn = $state('');
	let summaryMy = $state('');
	let coverUrl = $state('');
	let formMedia: string[] = [];
	let initialMedia = new Set<string>();
	let liveUrl = $state('');
	let repoUrl = $state('');
	let tagsText = $state('');
	let status = $state<'live' | 'experiment' | 'archived' | 'draft'>('live');

	let titleError = $state('');
	let liveUrlError = $state('');
	let uploading = $state(false);
	let saving = $state(false);
	let formEl = $state<HTMLFormElement | null>(null);
	let initializedFor = $state<string | null | undefined>(undefined);

	let cropFile = $state<File | null>(null);
	let cropOpen = $state(false);
	let dragActive = $state(false);

	$effect(() => {
		const key = item?.id ?? null;
		if (initializedFor === key) return;
		initializedFor = key;

		if (item) {
			titleEn = item.title_en;
			titleMy = item.title_my;
			summaryEn = item.summary_en;
			summaryMy = item.summary_my;
			coverUrl = item.cover_url;
			formMedia = item.cover_url ? [item.cover_url] : [];
			initialMedia = new Set(formMedia);
			liveUrl = item.live_url;
			repoUrl = item.repo_url ?? '';
			tagsText = (item.tags ?? []).join(', ');
			status = item.status;
		} else {
			formMedia = [];
			initialMedia = new Set();
		}
	});

	const enEmptyCount = $derived([titleEn, summaryEn].filter((v) => !v.trim()).length);
	const myEmptyCount = $derived([titleMy, summaryMy].filter((v) => !v.trim()).length);

	const langTabs = $derived([
		{ id: 'en', label: enEmptyCount > 0 ? `English (${enEmptyCount} empty)` : 'English' },
		{ id: 'my', label: myEmptyCount > 0 ? `မြန်မာ (${myEmptyCount} empty)` : 'မြန်မာ' }
	]);

	async function uploadCoverFile(file: File) {
		uploading = true;
		try {
			coverUrl = await uploadLabMedia(file);
			formMedia.push(coverUrl);
			cropOpen = false;
			cropFile = null;
			toast.success('Cover media uploaded');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Upload failed');
		} finally {
			uploading = false;
		}
	}

	async function processSelectedCover(file: File) {
		const isGifOrVideo =
			file.type === 'image/gif' || file.type === 'video/mp4' || file.type === 'video/webm';

		if (isGifOrVideo) {
			await uploadCoverFile(file);
			return;
		}

		cropFile = file;
		cropOpen = true;
	}

	async function handleCoverUpload(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		input.value = '';
		await processSelectedCover(file);
	}

	async function handleDrop(e: DragEvent) {
		e.preventDefault();
		dragActive = false;
		const file = e.dataTransfer?.files?.[0];
		if (uploading || !file) return;
		if (!file.type.startsWith('image/') && file.type !== 'video/mp4' && file.type !== 'video/webm') {
			return;
		}
		await processSelectedCover(file);
	}

	function handleCropCancel() {
		cropOpen = false;
		cropFile = null;
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		titleError = '';
		liveUrlError = '';

		if (!titleEn.trim()) {
			titleError = 'English title is required.';
			langTab = 'en';
			await tick();
			formEl?.querySelector<HTMLInputElement>('#lab-title-en')?.focus();
			toast.error('Please enter an English title.');
			return;
		}
		if (!liveUrl.trim()) {
			liveUrlError = 'Live URL is required.';
			await tick();
			formEl?.querySelector<HTMLInputElement>('#lab-live-url')?.focus();
			toast.error('Please enter a Live URL.');
			return;
		}

		const supabase = getSupabase();
		if (!supabase) {
			toast.error('Connect Supabase in .env first.');
			return;
		}

		saving = true;
		const targetId = item?.id ?? null;
		const ownedMedia = [...formMedia];
		const normalizedLive = /^https?:\/\//i.test(liveUrl.trim()) ? liveUrl.trim() : `https://${liveUrl.trim()}`;
		const normalizedRepo = repoUrl.trim()
			? /^https?:\/\//i.test(repoUrl.trim())
				? repoUrl.trim()
				: `https://${repoUrl.trim()}`
			: '';

		const payload = {
			title_en: titleEn.trim(),
			title_my: titleMy.trim(),
			summary_en: summaryEn.trim(),
			summary_my: summaryMy.trim(),
			cover_url: coverUrl.trim(),
			live_url: normalizedLive,
			repo_url: normalizedRepo,
			tags: Array.from(
				new Set(
					tagsText
						.split(',')
						.map((t) => t.trim())
						.filter(Boolean)
				)
			),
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

		toast.success(targetId ? 'Lab project updated' : 'Lab project added');
		if (!(await removeStudioMedia(ownedMedia.filter((url) => url !== payload.cover_url)))) {
			toast.warning('Saved, but the old cover could not be deleted from storage.');
		}
		goto('/admin/lab');
	}

	async function handleDelete() {
		if (!item) return;
		const confirmed = await confirmDialog.ask({
			title: `Delete "${item.title_en}"?`,
			message: 'This removes the Lab project and its cover media permanently.',
			confirmText: 'Delete project',
			tone: 'danger',
			requireText: item.title_en
		});
		if (!confirmed) return;

		const supabase = getSupabase();
		if (!supabase) return;
		const { data, error } = await supabase
			.from('lab_items')
			.delete()
			.eq('id', item.id)
			.select('id');
		if (error || !data?.length) {
			toast.error(
				error?.message ?? 'Lab item was not deleted. Check that this account is the studio owner.'
			);
			return;
		}

		toast.success('Lab item deleted');
		const allToRemove = Array.from(new Set([...formMedia, ...initialMedia]));
		if (!(await removeStudioMedia(allToRemove))) {
			toast.warning('Lab item deleted, but its cover could not be deleted from storage.');
		}
		goto('/admin/lab');
	}

	async function handleCancel() {
		const unsaved = formMedia.filter((url) => !initialMedia.has(url));
		if (unsaved.length > 0) {
			await removeStudioMedia(unsaved);
		}
		goto('/admin/lab');
	}
</script>

<div class="editor-page">
	<div class="editor-topbar">
		<Button href="/admin/lab" variant="icon" size="sm" ariaLabel="Back to Lab">
			<ArrowLeft size={16} weight="bold" />
		</Button>
		<div>
			<h1>{item ? 'Edit Lab Project' : 'New Lab Project'}</h1>
			<p>Showcase external online projects, apps, and experiments.</p>
		</div>
	</div>

	<form class="editor-form" bind:this={formEl} onsubmit={handleSubmit} novalidate>
		<label
			class={['upload-trigger', dragActive && 'upload-trigger--active']}
			ondragover={(e) => {
				e.preventDefault();
				dragActive = true;
			}}
			ondragleave={() => (dragActive = false)}
			ondrop={handleDrop}
		>
			<span class="upload-trigger__icon" aria-hidden="true">
				<UploadSimple size={22} />
			</span>
			<span class="upload-trigger__title">
				{uploading
					? 'Uploading media...'
					: coverUrl
						? 'Click or drop to replace cover media'
						: 'Click or drop cover image or video here'}
			</span>
			<span class="upload-trigger__hint">
				JPG, PNG, WebP (with crop &amp; rotate), animated GIF, or MP4/WebM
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
				<Input
					id="lab-title-en"
					label="Title"
					bind:value={titleEn}
					placeholder="Shader Playground"
					required
					error={titleError}
					state={!titleError && titleEn.trim() ? 'success' : 'default'}
					oninput={() => {
						if (titleError && titleEn.trim()) titleError = '';
					}}
				/>
				<Textarea label="Short Summary" bind:value={summaryEn} rows={3} maxlength={240} showCount />
			</div>
		{:else}
			<div class="lang-fields" lang="my">
				<Input id="lab-title-my" label="ခေါင်းစဉ် (မြန်မာ)" bind:value={titleMy} placeholder="Shader စမ်းသပ်ခန်း" />
				<Textarea label="အကျဉ်းချုပ် (မြန်မာ)" bind:value={summaryMy} rows={3} maxlength={240} showCount />
			</div>
		{/if}

		<div class="grid-2">
			<Input
				id="lab-live-url"
				label="Live URL"
				type="url"
				bind:value={liveUrl}
				placeholder="https://..."
				required
				error={liveUrlError}
				state={!liveUrlError && liveUrl.trim() ? 'success' : 'default'}
				oninput={() => {
					if (liveUrlError && liveUrl.trim()) liveUrlError = '';
				}}
			/>
			<Input label="Repo URL (optional)" type="url" bind:value={repoUrl} placeholder="https://github.com/..." />
			<Input label="Tags (comma-separated)" bind:value={tagsText} placeholder="Three.js, WebGL, App" />
			<Select
				label="Status"
				bind:value={status}
				options={[
					{ value: 'live', label: 'Live' },
					{ value: 'experiment', label: 'Experiment' },
					{ value: 'archived', label: 'Archived' },
					{ value: 'draft', label: 'Draft (Hidden)' }
				]}
			/>
		</div>

		<div class="form-actions">
			<div class="form-actions__primary">
				<Button type="submit" variant="primary" loading={saving}>
					{item ? 'Save Changes' : 'Add to Lab'}
				</Button>
				<Button variant="ghost" onclick={handleCancel}>Cancel</Button>
			</div>

			{#if item}
				<Button
					variant="danger"
					size="md"
					iconOnly
					ariaLabel="Delete project"
					onclick={handleDelete}
				>
					<Trash size={18} />
				</Button>
			{/if}
		</div>
	</form>
</div>

<ImageCropModal
	bind:open={cropOpen}
	file={cropFile}
	defaultAspect="4:3"
	confirmLabel="Crop & Upload"
	busy={uploading}
	onconfirm={uploadCoverFile}
	onuseoriginal={uploadCoverFile}
	oncancel={handleCropCancel}
/>

<style>
	.editor-page {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.editor-topbar {
		display: flex;
		align-items: flex-start;
		gap: 0.9rem;
	}

	.editor-topbar h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		margin-bottom: 0.2rem;
	}

	.editor-topbar p {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.editor-form {
		padding: 1.4rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		display: flex;
		flex-direction: column;
		gap: 1.15rem;
	}

	.upload-trigger {
		position: relative;
		min-height: 156px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		padding: 1.75rem 1.25rem;
		text-align: center;
		border-radius: var(--radius-md);
		border: 1.5px dashed var(--border-strong);
		background-color: var(--bg-base);
		color: var(--text-secondary);
		cursor: pointer;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover,
		&.upload-trigger--active {
			border-color: var(--color-primary);
			background-color: var(--color-primary-soft);
			color: var(--text-primary);
		}

		&:hover .upload-trigger__icon,
		&.upload-trigger--active .upload-trigger__icon {
			border-color: var(--color-primary);
			color: var(--color-primary);
		}

		&:focus-within {
			border-color: var(--color-primary);
			box-shadow: var(--focus-ring);
		}
	}

	.upload-trigger__icon {
		width: 48px;
		height: 48px;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		color: var(--text-secondary);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 0.15rem;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);
	}

	.upload-trigger__title {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
	}

	.upload-trigger__hint {
		font-size: var(--text-xs);
		color: var(--text-muted);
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
		max-width: 300px;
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
		grid-template-columns: 1fr;
		gap: 0.85rem;
	}

	@media (min-width: 640px) {
		.grid-2 {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.form-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding-top: 1.4rem;
		border-top: 1px solid var(--border-subtle);
	}

	.form-actions__primary {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}
</style>
