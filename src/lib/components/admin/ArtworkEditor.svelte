<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import Camera from 'phosphor-svelte/lib/Camera';
	import Check from 'phosphor-svelte/lib/Check';
	import Translate from 'phosphor-svelte/lib/Translate';
	import Trash from 'phosphor-svelte/lib/Trash';
	import UploadSimple from 'phosphor-svelte/lib/UploadSimple';
	import X from 'phosphor-svelte/lib/X';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Textarea from '$components/ui/Textarea.svelte';
	import Select from '$components/ui/Select.svelte';
	import MultiSelect from '$components/ui/MultiSelect.svelte';
	import Switch from '$components/ui/Switch.svelte';
	import Tabs from '$components/ui/Tabs.svelte';
	import Alert from '$components/ui/Alert.svelte';
	import ImageCropModal from '$components/admin/ImageCropModal.svelte';
	import { getSupabase } from '$lib/supabase';
	import { removeStudioMedia, uploadStudioImage } from '$lib/utils/image';
	import { createUniqueSlug } from '$lib/utils/slug';
	import { isUntitledArtwork, getArtworkCategoryIds } from '$lib/utils/artwork';
	import { toast } from '$lib/stores/toast.svelte';
	import { confirmDialog } from '$lib/stores/confirm.svelte';
	import type { Artwork, ArtworkAvailability, ArtworkImage, Category, CurrencyCode } from '$types/studio';

	interface Props {
		artwork?: Artwork | null;
		categories: Category[];
	}

	let { artwork = null, categories }: Props = $props();

	let bilingualMode = $state(false);
	let langTab = $state<'en' | 'my'>('en');
	let untitled = $state(false);
	let titleEn = $state('');
	let titleMy = $state('');
	let savedTitleEn = '';
	let savedTitleMy = '';
	let mediumEn = $state('');
	let mediumMy = $state('');
	let artistNameEn = $state('');
	let artistNameMy = $state('');
	let dimensions = $state('');
	let year = $state(String(new Date().getFullYear()));
	let edition = $state('');
	let availability = $state<ArtworkAvailability | ''>('');
	let priceAmount = $state('');
	let priceCurrency = $state<CurrencyCode>('MMK');
	let showPrice = $state(false);
	let categoryIds = $state<string[]>([]);
	let descriptionEn = $state('');
	let descriptionMy = $state('');
	let featured = $state(false);
	let status = $state<'published' | 'draft'>('published');
	let images = $state<ArtworkImage[]>([]);
	let formMedia: string[] = [];
	let initialMedia = new Set<string>();

	let titleError = $state('');
	let yearWarning = $state('');
	let uploading = $state(false);
	let saving = $state(false);
	let formEl = $state<HTMLFormElement | null>(null);
	let initializedFor = $state<string | null | undefined>(undefined);

	let cropQueue = $state<File[]>([]);
	let cropIndex = $state(0);
	let cropOpen = $state(false);
	let uploadedInBatch = $state(0);
	let dragActive = $state(false);

	const activeCropFile = $derived(cropQueue[cropIndex] ?? null);
	const cropQueueLabel = $derived(cropQueue.length > 1 ? `${cropIndex + 1} of ${cropQueue.length}` : '');
	const cropConfirmLabel = $derived(
		cropIndex < cropQueue.length - 1 ? 'Crop & Next' : 'Crop & Upload'
	);

	$effect(() => {
		const key = artwork?.id ?? null;
		if (initializedFor === key) return;
		initializedFor = key;

		if (artwork) {
			untitled = isUntitledArtwork(artwork);
			titleEn = untitled ? '' : artwork.title_en;
			titleMy = untitled ? '' : artwork.title_my;
			savedTitleEn = titleEn;
			savedTitleMy = titleMy;
			mediumEn = artwork.medium_en;
			mediumMy = artwork.medium_my;
			bilingualMode = Boolean(
				artwork.title_my?.trim() ||
					artwork.medium_my?.trim() ||
					artwork.artist_name_my?.trim() ||
					artwork.description_my?.trim()
			);
			artistNameEn = artwork.artist_name_en ?? '';
			artistNameMy = artwork.artist_name_my ?? '';
			dimensions = artwork.dimensions;
			year = artwork.year ? String(artwork.year) : '';
			edition = artwork.edition ?? '';
			availability = artwork.availability ?? '';
			priceAmount = artwork.price_amount != null ? String(artwork.price_amount) : '';
			priceCurrency = artwork.price_currency === 'USD' ? 'USD' : 'MMK';
			showPrice = Boolean(artwork.show_price);
			categoryIds = getArtworkCategoryIds(artwork);
			descriptionEn = artwork.description_en;
			descriptionMy = artwork.description_my;
			featured = artwork.featured;
			status = artwork.status;
			images = [...(artwork.images ?? [])];
			formMedia = images.map((img) => img.url);
			initialMedia = new Set(formMedia);
		} else {
			categoryIds = [];
			formMedia = [];
			initialMedia = new Set();
			const supabase = getSupabase();
			if (supabase) {
				supabase
					.from('studio_settings')
					.select('default_currency')
					.eq('id', 'default')
					.maybeSingle()
					.then(({ data }) => {
						if (data?.default_currency === 'USD' || data?.default_currency === 'MMK') {
							priceCurrency = data.default_currency;
						}
					});
			}
		}
	});

	const enEmptyCount = $derived(
		[untitled ? 'Untitled' : titleEn, mediumEn, descriptionEn].filter((v) => !v.trim()).length
	);
	const myEmptyCount = $derived(
		[untitled ? 'Untitled' : titleMy, mediumMy, descriptionMy].filter((v) => !v.trim()).length
	);

	function toggleUntitled() {
		if (!untitled) {
			savedTitleEn = titleEn;
			savedTitleMy = titleMy;
			titleEn = '';
			titleMy = '';
			titleError = '';
			untitled = true;
		} else {
			untitled = false;
			titleEn = savedTitleEn;
			titleMy = savedTitleMy;
		}
	}

	const langTabs = $derived([
		{ id: 'en', label: enEmptyCount > 0 ? `English (${enEmptyCount} empty)` : 'English' },
		{ id: 'my', label: myEmptyCount > 0 ? `မြန်မာ (${myEmptyCount} empty)` : 'မြန်မာ' }
	]);

	function validateYear() {
		const yearStr = String(year ?? '').trim();
		if (!yearStr) {
			yearWarning = '';
			return;
		}
		const n = Number(yearStr);
		if (Number.isNaN(n) || n < 1900 || n > 2100) {
			yearWarning = 'Check that the year is a valid 4-digit year.';
		} else {
			yearWarning = '';
		}
	}

	function queueFiles(files: FileList | File[]) {
		const imageFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
		if (imageFiles.length === 0) return;
		cropQueue = imageFiles;
		cropIndex = 0;
		uploadedInBatch = 0;
		cropOpen = true;
	}

	function handleFileSelect(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		if (!input.files || input.files.length === 0) return;
		queueFiles(input.files);
		input.value = '';
	}

	function handleDrop(e: DragEvent) {
		e.preventDefault();
		dragActive = false;
		if (uploading || !e.dataTransfer?.files?.length) return;
		queueFiles(e.dataTransfer.files);
	}

	async function uploadCroppedArtworkFile(fileToUpload: File) {
		uploading = true;
		try {
			const uploaded = await uploadStudioImage(fileToUpload, 'artworks');
			images = [...images, uploaded];
			formMedia.push(uploaded.url);
			uploadedInBatch += 1;

			if (cropIndex < cropQueue.length - 1) {
				cropIndex += 1;
			} else {
				const count = uploadedInBatch;
				cropOpen = false;
				cropQueue = [];
				cropIndex = 0;
				uploadedInBatch = 0;
				toast.success(
					count > 1
						? `${count} images compressed (WebP) & uploaded`
						: 'Image compressed (WebP) & uploaded'
				);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Upload failed');
		} finally {
			uploading = false;
		}
	}

	function handleCropCancel() {
		if (uploadedInBatch > 0) {
			toast.info(
				uploadedInBatch === 1
					? '1 image uploaded; remaining crop cancelled.'
					: `${uploadedInBatch} images uploaded; remaining crops cancelled.`
			);
		}
		cropOpen = false;
		cropQueue = [];
		cropIndex = 0;
		uploadedInBatch = 0;
	}

	function removeImage(index: number) {
		images = images.filter((_, idx) => idx !== index);
	}

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		titleError = '';

		if (!untitled && !titleEn.trim()) {
			titleError = 'English title is required, or tick Untitled.';
			langTab = 'en';
			await tick();
			formEl?.querySelector<HTMLInputElement>('#artwork-title-en')?.focus();
			toast.error('Please enter an English title or tick Untitled.');
			return;
		}

		const supabase = getSupabase();
		if (!supabase) {
			toast.error('Connect Supabase in .env first.');
			return;
		}

		saving = true;
		try {
			const targetId = artwork?.id ?? null;
			const ownedMedia = [...formMedia];
			const finalTitleEn = untitled ? 'Untitled' : titleEn.trim();
			const finalTitleMy = untitled ? '' : titleMy.trim();
			const cleanCategoryIds = Array.from(new Set(categoryIds.filter(Boolean)));
			const rawPriceStr = String(priceAmount ?? '').trim();
			const parsedPrice = rawPriceStr ? Number(rawPriceStr) : null;
			const rawYearStr = String(year ?? '').trim();
			const parsedYear = rawYearStr ? Number(rawYearStr) : null;
			const payload = {
				category_id: cleanCategoryIds[0] ?? null,
				category_ids: cleanCategoryIds,
				title_en: finalTitleEn,
				title_my: finalTitleMy,
				medium_en: mediumEn.trim(),
				medium_my: mediumMy.trim(),
				artist_name_en: artistNameEn.trim(),
				artist_name_my: artistNameMy.trim(),
				dimensions: dimensions.trim(),
				year: parsedYear !== null && !Number.isNaN(parsedYear) ? parsedYear : null,
				edition: edition.trim(),
				availability: availability || null,
				price_amount:
					parsedPrice !== null && !Number.isNaN(parsedPrice) && parsedPrice >= 0 ? parsedPrice : null,
				price_currency: priceCurrency,
				show_price: showPrice,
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
					slug = await createUniqueSlug('artworks', finalTitleEn);
				} catch (err) {
					toast.error(err instanceof Error ? err.message : 'Could not create slug');
					return;
				}
			}

			const { error } = targetId
				? await supabase.from('artworks').update(payload).eq('id', targetId)
				: await supabase.from('artworks').insert({ ...payload, slug });

			if (error) {
				if (error.message.includes('category_ids')) {
					toast.error('Run the multi-category SQL migration in Supabase SQL Editor first.');
				} else {
					toast.error(error.message);
				}
				return;
			}

			toast.success(targetId ? 'Artwork updated' : 'Artwork published');
			const kept = new Set(payload.images.map((img) => img.url));
			if (!(await removeStudioMedia(ownedMedia.filter((url) => !kept.has(url))))) {
				toast.warning('Saved, but removed images could not be deleted from storage.');
			}
			goto('/admin/artworks');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Could not save artwork');
		} finally {
			saving = false;
		}
	}

	async function handleDelete() {
		if (!artwork) return;
		const confirmName = isUntitledArtwork(artwork) ? 'Untitled' : artwork.title_en;
		const confirmed = await confirmDialog.ask({
			title: `Delete "${confirmName}"?`,
			message: 'This removes the artwork and all of its uploaded images permanently.',
			confirmText: 'Delete artwork',
			tone: 'danger',
			requireText: confirmName
		});
		if (!confirmed) return;

		const supabase = getSupabase();
		if (!supabase) return;
		const { data, error } = await supabase
			.from('artworks')
			.delete()
			.eq('id', artwork.id)
			.select('id');
		if (error || !data?.length) {
			toast.error(
				error?.message ?? 'Artwork was not deleted. Check that this account is the studio owner.'
			);
			return;
		}

		toast.success('Artwork deleted');
		const allToRemove = Array.from(new Set([...formMedia, ...initialMedia]));
		if (!(await removeStudioMedia(allToRemove))) {
			toast.warning('Artwork deleted, but its images could not be deleted from storage.');
		}
		goto('/admin/artworks');
	}

	async function handleCancel() {
		const unsaved = formMedia.filter((url) => !initialMedia.has(url));
		if (unsaved.length > 0) {
			await removeStudioMedia(unsaved);
		}
		goto('/admin/artworks');
	}
</script>

<div class="editor-page">
	<div class="editor-topbar">
		<Button href="/admin/artworks" variant="icon" size="sm" ariaLabel="Back to artworks">
			<ArrowLeft size={16} weight="bold" />
		</Button>
		<div class="editor-topbar__title">
			<h1>{artwork ? 'Edit Artwork' : 'New Artwork'}</h1>
			<p>Add your artworks. Images are resized for the web automatically.</p>
		</div>
		<div class="editor-topbar__save">
			<Button
				type="button"
				variant="primary"
				size="sm"
				loading={saving}
				onclick={() => formEl?.requestSubmit()}
			>
				{artwork ? 'Save' : 'Publish'}
			</Button>
		</div>
	</div>

	<form class="editor-form" bind:this={formEl} onsubmit={handleSubmit} novalidate>
		<!-- Section 1: Photos -->
		<section class="editor-section">
			<div class="editor-section__head">
				<h2>Photos</h2>
				<p>Upload from gallery or capture directly with your camera.</p>
			</div>

			<div class="upload-box">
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
						{uploading ? 'Uploading images...' : 'Choose or drop artwork images'}
					</span>
					<span class="upload-trigger__hint">
						JPG, PNG, WebP · Crop, rotate &amp; auto-compress
					</span>
					<input
						class="sr-only-input"
						type="file"
						accept="image/*"
						multiple
						disabled={uploading}
						onchange={handleFileSelect}
					/>
				</label>

				<label class={['camera-trigger', uploading && 'camera-trigger--disabled']}>
					<Camera size={18} weight="bold" />
					<span>Take Photo with Camera</span>
					<input
						class="sr-only-input"
						type="file"
						accept="image/*"
						capture="environment"
						disabled={uploading}
						onchange={handleFileSelect}
					/>
				</label>

				{#if images.length === 0}
					<Alert tone="warning" title="No images uploaded yet">
						Upload or capture at least one painting photo so this piece appears properly in the gallery.
					</Alert>
				{:else}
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
		</section>

		<!-- Section 2: Artwork Details -->
		<section class="editor-section">
			<div class="editor-section__head editor-section__head--row">
				<div>
					<h2>Artwork Details</h2>
					<p>Write in English or Myanmar, or enable bilingual mode to add both.</p>
				</div>
				<button
					type="button"
					class={['bilingual-toggle', bilingualMode && 'bilingual-toggle--active']}
					aria-pressed={bilingualMode}
					onclick={() => {
						bilingualMode = !bilingualMode;
						if (!bilingualMode) langTab = 'en';
					}}
				>
					<Translate size={15} weight="bold" />
					<span>{bilingualMode ? 'Bilingual On' : 'Add EN & MM'}</span>
				</button>
			</div>

			{#if bilingualMode}
				<Tabs items={langTabs} bind:active={langTab} variant="underline" />
			{/if}

			{#if !bilingualMode || langTab === 'en'}
				<div class="lang-fields">
					<div class="grid-2">
						<Input
							id="artwork-title-en"
							label="Title"
							bind:value={titleEn}
							placeholder={untitled ? 'Untitled' : 'Golden Rain / ပိတောက်မိုး'}
							required={!untitled}
							disabled={untitled}
							error={titleError}
							state={!titleError && !untitled && titleEn.trim() ? 'success' : 'default'}
							oninput={() => {
								if (titleError && titleEn.trim()) titleError = '';
							}}
						>
							{#snippet trailing()}
								<button
									type="button"
									role="checkbox"
									aria-checked={untitled}
									class={['untitled-tick', untitled && 'untitled-tick--active']}
									onclick={toggleUntitled}
								>
									<span class="untitled-tick__box" aria-hidden="true">
										{#if untitled}
											<Check size={11} weight="bold" />
										{/if}
									</span>
									<span>Untitled</span>
								</button>
							{/snippet}
						</Input>
						<Input label="Medium" bind:value={mediumEn} placeholder="Acrylic on canvas" />
					</div>
					<Input
						label="Artist Name (optional override)"
						bind:value={artistNameEn}
						placeholder="Defaults to Studio Settings artist name"
					/>
					<Textarea label="Story / Notes" bind:value={descriptionEn} rows={4} maxlength={1500} showCount />
				</div>
			{:else}
				<div class="lang-fields" lang="my">
					<div class="grid-2">
						<Input
							id="artwork-title-my"
							label="ခေါင်းစဉ် (မြန်မာ)"
							bind:value={titleMy}
							placeholder={untitled ? 'Untitled' : 'ပိတောက်မိုး'}
							disabled={untitled}
						>
							{#snippet trailing()}
								<button
									type="button"
									role="checkbox"
									aria-checked={untitled}
									class={['untitled-tick', untitled && 'untitled-tick--active']}
									onclick={toggleUntitled}
								>
									<span class="untitled-tick__box" aria-hidden="true">
										{#if untitled}
											<Check size={11} weight="bold" />
										{/if}
									</span>
									<span>Untitled</span>
								</button>
							{/snippet}
						</Input>
						<Input label="အသုံးပြုပစ္စည်း (မြန်မာ)" bind:value={mediumMy} placeholder="ကင်းဗတ်ပေါ် အခရိုင်းလစ်" />
					</div>
					<Input
						label="Artist အမည် (မထည့်ပါက Studio Settings အမည်သုံးမည်)"
						bind:value={artistNameMy}
						placeholder="Studio Settings မှ အမည်ကို အလိုအလျောက်သုံးမည်"
					/>
					<Textarea label="မှတ်စု (မြန်မာ)" bind:value={descriptionMy} rows={4} maxlength={1500} showCount />
				</div>
			{/if}
		</section>

		<!-- Section 3: Specifications -->
		<section class="editor-section">
			<div class="editor-section__head">
				<h2>Specifications</h2>
			</div>
			<div class="grid-2">
				<Input label="Dimensions" bind:value={dimensions} placeholder="24 × 36 in" />
				<Input
					label="Year"
					type="number"
					bind:value={year}
					placeholder="2026"
					state={yearWarning ? 'warning' : 'default'}
					message={yearWarning}
					oninput={validateYear}
				/>
				<MultiSelect
					label="Categories"
					bind:value={categoryIds}
					placeholder="Uncategorized (select one or more)"
					options={categories.map((c) => ({ value: c.id, label: c.name_en }))}
				/>
				<Input label="Edition (optional)" bind:value={edition} placeholder="Original 1 of 1" />
			</div>
		</section>

		<!-- Section 4: Availability & Pricing -->
		<section class="editor-section">
			<div class="editor-section__head">
				<h2>Availability &amp; Pricing</h2>
			</div>
			<div class="grid-2">
				<Select
					label="Availability"
					bind:value={availability}
					options={[
						{ value: '', label: 'None (not shown)' },
						{ value: 'available', label: 'Available' },
						{ value: 'sold', label: 'Sold' },
						{ value: 'not_for_sale', label: 'Not For Sale' },
						{ value: 'reserved', label: 'Reserved' }
					]}
				/>
				<Select
					label="Currency"
					bind:value={priceCurrency}
					options={[
						{ value: 'MMK', label: 'MMK' },
						{ value: 'USD', label: 'USD' }
					]}
				/>
				<Input
					label="Price (optional)"
					type="number"
					bind:value={priceAmount}
					placeholder="250000"
				/>
			</div>
			<Switch
				label="Show price publicly"
				description="Display the price on the artwork detail page (hidden when turned off or marked Sold)."
				bind:checked={showPrice}
			/>
		</section>

		<!-- Section 5: Publishing -->
		<section class="editor-section">
			<div class="editor-section__head">
				<h2>Publishing</h2>
			</div>
			<Select
				label="Visibility"
				bind:value={status}
				options={[
					{ value: 'published', label: 'Published' },
					{ value: 'draft', label: 'Draft' }
				]}
			/>
			<Switch
				label="Show in Featured tab"
				description="Highlights this work in the Featured gallery view."
				bind:checked={featured}
			/>
		</section>

		<div class="form-actions">
			<div class="form-actions__primary">
				<Button type="submit" variant="primary" loading={saving}>
					{artwork ? 'Save Changes' : 'Publish Artwork'}
				</Button>
				<Button variant="ghost" onclick={handleCancel}>Cancel</Button>
			</div>

			{#if artwork}
				<Button
					variant="danger"
					size="md"
					iconOnly
					ariaLabel="Delete artwork"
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
	file={activeCropFile}
	defaultAspect="free"
	queueLabel={cropQueueLabel}
	confirmLabel={cropConfirmLabel}
	busy={uploading}
	onconfirm={uploadCroppedArtworkFile}
	onuseoriginal={uploadCroppedArtworkFile}
	oncancel={handleCropCancel}
/>

<style>
	.editor-page {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 0;
	}

	.editor-topbar {
		position: sticky;
		top: 0;
		z-index: 25;
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: calc(env(safe-area-inset-top, 0px) + 0.75rem) 1rem 0.75rem;
		background-color: rgba(24, 24, 24, 0.94);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border-bottom: 1px solid var(--border-subtle);
	}

	.editor-topbar__title {
		flex: 1;
		min-width: 0;
	}

	.editor-topbar h1 {
		font-size: var(--text-lg);
		font-weight: 700;
		margin: 0;
	}

	.editor-topbar p {
		display: none;
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.editor-topbar__save {
		flex-shrink: 0;
	}

	.editor-form {
		padding: 1.15rem 1rem 2rem;
		display: flex;
		flex-direction: column;
		gap: 1.75rem;
	}

	@media (min-width: 768px) {
		.editor-page {
			gap: 1.5rem;
		}

		.editor-topbar {
			position: static;
			padding: 0;
			background: transparent;
			backdrop-filter: none;
			-webkit-backdrop-filter: none;
			border-bottom: none;
			align-items: flex-start;
		}

		.editor-topbar h1 {
			font-size: var(--text-2xl);
			margin-bottom: 0.2rem;
		}

		.editor-topbar p {
			display: block;
		}

		.editor-topbar__save {
			display: none;
		}

		.editor-form {
			padding: 1.5rem;
			border-radius: var(--radius-lg);
			background-color: var(--bg-surface);
			border: 1px solid var(--border-default);
		}
	}

	.editor-section {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding-bottom: 1.5rem;
		border-bottom: 1px solid var(--border-subtle);
	}

	.editor-section:last-of-type {
		padding-bottom: 0;
		border-bottom: none;
	}

	.editor-section__head {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}

	.editor-section__head--row {
		flex-direction: row;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.editor-section__head h2 {
		font-size: var(--text-base);
		font-weight: 600;
		color: var(--text-primary);
	}

	.editor-section__head p {
		font-size: var(--text-xs);
		color: var(--text-muted);
		line-height: 1.45;
	}

	.bilingual-toggle {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		height: 32px;
		padding: 0 0.75rem;
		border-radius: var(--radius-pill);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-secondary);
		background-color: var(--bg-elevated);
		border: 1px solid var(--border-default);
		white-space: nowrap;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
			border-color: var(--border-strong);
		}
	}

	.bilingual-toggle--active {
		background-color: var(--color-primary-soft);
		border-color: var(--color-primary);
		color: var(--color-primary);
	}

	.camera-trigger {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-height: 44px;
		padding: 0.6rem 1rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-elevated);
		border: 1px solid var(--border-default);
		color: var(--text-primary);
		font-size: var(--text-sm);
		font-weight: 600;
		cursor: pointer;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			background-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--color-primary);
			color: var(--color-primary);
		}
	}

	.camera-trigger--disabled {
		opacity: 0.5;
		pointer-events: none;
	}

	.upload-box {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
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

	.thumb-grid {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
	}

	.thumb {
		position: relative;
		width: 88px;
		height: 88px;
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

	.lang-fields {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.untitled-tick {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		height: 30px;
		padding: 0 0.65rem 0 0.45rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--text-secondary);
		white-space: nowrap;
		cursor: pointer;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-strong);
			color: var(--text-primary);
		}
	}

	.untitled-tick--active {
		background-color: var(--color-primary-soft);
		border-color: var(--color-primary);
		color: var(--color-primary);
	}

	.untitled-tick__box {
		width: 15px;
		height: 15px;
		border-radius: 4px;
		border: 1.5px solid currentColor;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.untitled-tick--active .untitled-tick__box {
		background-color: var(--color-primary);
		border-color: var(--color-primary);
		color: var(--color-primary-ink);
	}

	.grid-2 {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.9rem;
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
