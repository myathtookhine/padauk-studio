<script lang="ts">
	import Images from 'phosphor-svelte/lib/Images';
	import Tag from 'phosphor-svelte/lib/Tag';
	import Flask from 'phosphor-svelte/lib/Flask';
	import DownloadSimple from 'phosphor-svelte/lib/DownloadSimple';
	import Plus from 'phosphor-svelte/lib/Plus';
	import ArrowRight from 'phosphor-svelte/lib/ArrowRight';
	import Trash from 'phosphor-svelte/lib/Trash';
	import ArrowsClockwise from 'phosphor-svelte/lib/ArrowsClockwise';
	import HardDrives from 'phosphor-svelte/lib/HardDrives';
	import Button from '$components/ui/Button.svelte';
	import Alert from '$components/ui/Alert.svelte';
	import Badge from '$components/ui/Badge.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import AnalyticsSection, {
		type AnalyticsArtworkMeta,
		type AnalyticsCategoryMeta,
		type AnalyticsLabMeta
	} from '$components/admin/AnalyticsSection.svelte';
	import { getSupabase, isSupabaseConfigured } from '$lib/supabase';
	import { toast } from '$lib/stores/toast.svelte';
	import { confirmDialog } from '$lib/stores/confirm.svelte';
	import { isUntitledArtwork } from '$lib/utils/artwork';
	import {
		getStudioStorageStats,
		listUnusedStudioMedia,
		deleteStudioMediaPaths,
		type StorageUsageStats,
		type UnusedMediaFile
	} from '$lib/utils/image';

	let stats = $state({ artworks: 0, categories: 0, lab: 0 });
	let artworkSummaries = $state<AnalyticsArtworkMeta[]>([]);
	let categorySummaries = $state<AnalyticsCategoryMeta[]>([]);
	let labSummaries = $state<AnalyticsLabMeta[]>([]);
	let loaded = $state(!isSupabaseConfigured());
	let exporting = $state(false);
	let scanningStorage = $state(false);
	let cleaningStorage = $state(false);
	let storageScanned = $state(false);
	let unusedFiles = $state<UnusedMediaFile[]>([]);
	let storageUsage = $state<StorageUsageStats | null>(null);
	let loadingStorageUsage = $state(isSupabaseConfigured());

	const unusedTotalBytes = $derived(unusedFiles.reduce((sum, f) => sum + f.size, 0));

	const draftArtworks = $derived(artworkSummaries.filter((a) => a.status === 'draft'));
	const untranslatedArtworks = $derived(
		artworkSummaries.filter((a) => !isUntitledArtwork(a) && !a.title_my?.trim())
	);

	const storagePercent = $derived.by(() => {
		if (!storageUsage || storageUsage.quotaBytes <= 0) return 0;
		return Math.min(100, (storageUsage.totalBytes / storageUsage.quotaBytes) * 100);
	});

	const storageTone = $derived(
		storagePercent >= 90 ? 'danger' : storagePercent >= 75 ? 'warning' : 'normal'
	);

	$effect(() => {
		loadStats();
		loadStorageUsage();
	});

	async function loadStats() {
		const supabase = getSupabase();
		if (!supabase) {
			loaded = true;
			return;
		}

		const [artRes, catRes, labRes] = await Promise.all([
			supabase
				.from('artworks')
				.select('id, title_en, title_my, images, status', { count: 'exact' })
				.order('sort_order')
				.order('created_at', { ascending: false }),
			supabase
				.from('categories')
				.select('id, name_en, name_my', { count: 'exact' })
				.order('sort_order')
				.order('created_at'),
			supabase
				.from('lab_items')
				.select('id, title_en, title_my, cover_url', { count: 'exact' })
				.order('sort_order')
				.order('created_at', { ascending: false })
		]);

		artworkSummaries = (artRes.data as AnalyticsArtworkMeta[]) ?? [];
		categorySummaries = (catRes.data as AnalyticsCategoryMeta[]) ?? [];
		labSummaries = (labRes.data as AnalyticsLabMeta[]) ?? [];
		stats = {
			artworks: artRes.count ?? artworkSummaries.length,
			categories: catRes.count ?? categorySummaries.length,
			lab: labRes.count ?? labSummaries.length
		};
		loaded = true;
	}

	async function loadStorageUsage() {
		if (!isSupabaseConfigured()) {
			loadingStorageUsage = false;
			return;
		}
		loadingStorageUsage = true;
		try {
			storageUsage = await getStudioStorageStats();
		} catch {
			// Ignore silently if storage policies haven't been applied yet
		} finally {
			loadingStorageUsage = false;
		}
	}

	async function exportBackup() {
		const supabase = getSupabase();
		if (!supabase) {
			toast.error('Connect Supabase first to export backup.');
			return;
		}

		exporting = true;
		try {
			const [artworks, categories, lab_items, studio_settings] = await Promise.all([
				supabase.from('artworks').select('*', { count: 'exact' }).order('sort_order'),
				supabase.from('categories').select('*', { count: 'exact' }).order('sort_order'),
				supabase.from('lab_items').select('*', { count: 'exact' }).order('sort_order'),
				supabase.from('studio_settings').select('*', { count: 'exact' })
			]);

			for (const [table, res] of Object.entries({ artworks, categories, lab_items, studio_settings })) {
				if (res.error) throw new Error(`Backup failed (${table}): ${res.error.message}`);
				if (res.data.length < (res.count ?? 0)) {
					throw new Error(`Backup failed (${table}): only ${res.data.length} of ${res.count} rows returned`);
				}
			}

			const payload = {
				exported_at: new Date().toISOString(),
				artworks: artworks.data ?? [],
				categories: categories.data ?? [],
				lab_items: lab_items.data ?? [],
				studio_settings: studio_settings.data ?? []
			};

			const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
			const url = URL.createObjectURL(blob);
			const a = document.createElement('a');
			a.href = url;
			a.download = `padauk-studio-backup-${new Date().toISOString().slice(0, 10)}.json`;
			a.click();
			URL.revokeObjectURL(url);

			toast.success('Backup JSON downloaded');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Backup export failed');
		} finally {
			exporting = false;
		}
	}

	function formatBytes(bytes: number) {
		if (bytes <= 0) return '0 KB';
		if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
		if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
		return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
	}

	async function scanUnusedStorage() {
		scanningStorage = true;
		try {
			const [unused, usage] = await Promise.all([
				listUnusedStudioMedia(),
				getStudioStorageStats()
			]);
			unusedFiles = unused;
			storageUsage = usage;
			storageScanned = true;
			if (unusedFiles.length === 0) {
				toast.success('Storage is clean — no unused files found.');
			} else {
				toast.info(`Found ${unusedFiles.length} unused storage file${unusedFiles.length === 1 ? '' : 's'}.`);
			}
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Could not scan storage');
		} finally {
			scanningStorage = false;
		}
	}

	async function cleanUnusedStorage() {
		if (unusedFiles.length === 0) return;
		const confirmed = await confirmDialog.ask({
			title: `Delete ${unusedFiles.length} unused file${unusedFiles.length === 1 ? '' : 's'}?`,
			message: `This permanently deletes ${unusedFiles.length} orphan file${unusedFiles.length === 1 ? '' : 's'} (${formatBytes(unusedTotalBytes)}) not linked to any artwork or lab project.`,
			confirmText: 'Delete unused files',
			tone: 'danger'
		});
		if (!confirmed) return;

		cleaningStorage = true;
		try {
			const paths = unusedFiles.map((f) => f.path);
			const deletedCount = await deleteStudioMediaPaths(paths);
			if (deletedCount === 0) {
				toast.error('No files were deleted. Check your Supabase storage owner policies.');
				return;
			}
			toast.success(`Deleted ${deletedCount} unused file${deletedCount === 1 ? '' : 's'} from storage.`);
			const [unused, usage] = await Promise.all([
				listUnusedStudioMedia(),
				getStudioStorageStats()
			]);
			unusedFiles = unused;
			storageUsage = usage;
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Storage cleanup failed');
		} finally {
			cleaningStorage = false;
		}
	}
</script>

<section class="dash-head">
	<div>
		<h1>Overview</h1>
		<p>Manage your artworks, lab showcases, analytics, and cloud storage.</p>
	</div>
	<div class="dash-actions">
		<Button href="/admin/artworks/new" variant="primary" size="sm">
			<Plus size={16} weight="bold" />
			<span>New Artwork</span>
		</Button>
		<Button variant="secondary" size="sm" loading={exporting} onclick={exportBackup}>
			<DownloadSimple size={16} />
			<span>Export JSON</span>
		</Button>
	</div>
</section>

<section class="stat-grid">
	<a href="/admin/artworks" class="stat-card">
		<div class="stat-card__icon"><Images size={22} weight="duotone" /></div>
		{#if loaded}
			<span class="stat-card__value">{stats.artworks}</span>
		{:else}
			<Skeleton width="3rem" height="1.8rem" />
		{/if}
		<span class="stat-card__label">Artworks</span>
	</a>

	<a href="/admin/categories" class="stat-card">
		<div class="stat-card__icon"><Tag size={22} weight="duotone" /></div>
		{#if loaded}
			<span class="stat-card__value">{stats.categories}</span>
		{:else}
			<Skeleton width="3rem" height="1.8rem" />
		{/if}
		<span class="stat-card__label">Categories</span>
	</a>

	<a href="/admin/lab" class="stat-card">
		<div class="stat-card__icon"><Flask size={22} weight="duotone" /></div>
		{#if loaded}
			<span class="stat-card__value">{stats.lab}</span>
		{:else}
			<Skeleton width="3rem" height="1.8rem" />
		{/if}
		<span class="stat-card__label">Lab Showcases</span>
	</a>
</section>

{#if !loaded}
	<section class="attention-section">
		<Skeleton height="5.5rem" radius="var(--radius-lg)" />
	</section>
{:else}
	<section class="attention-section">
		{#if draftArtworks.length === 0 && untranslatedArtworks.length === 0}
			<Alert tone="success">Everything is published and translated.</Alert>
		{:else}
			<div class="attention-grid">
				{#if draftArtworks.length > 0}
					<div class="attention-card">
						<div class="attention-card__head">
							<h2>Draft artworks</h2>
							<Badge tone="draft">{draftArtworks.length}</Badge>
						</div>
						<ul class="attention-list">
							{#each draftArtworks as item (item.id)}
								<li>
									<a href="/admin/artworks/{item.id}" class="attention-link">
										<span class={[isUntitledArtwork(item) && 'title--untitled']}>
											{isUntitledArtwork(item) ? 'Untitled' : item.title_en}
										</span>
										<ArrowRight size={15} />
									</a>
								</li>
							{/each}
						</ul>
					</div>
				{/if}

				{#if untranslatedArtworks.length > 0}
					<div class="attention-card">
						<div class="attention-card__head">
							<h2>Missing Myanmar title</h2>
							<Badge tone="warning">{untranslatedArtworks.length}</Badge>
						</div>
						<ul class="attention-list">
							{#each untranslatedArtworks as item (item.id)}
								<li>
									<a href="/admin/artworks/{item.id}" class="attention-link">
										<span class={[isUntitledArtwork(item) && 'title--untitled']}>
											{isUntitledArtwork(item) ? 'Untitled' : item.title_en}
										</span>
										<ArrowRight size={15} />
									</a>
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			</div>
		{/if}
	</section>
{/if}

<AnalyticsSection
	artworks={artworkSummaries}
	categories={categorySummaries}
	labItems={labSummaries}
/>

<section class="storage-card">
	<div class="storage-card__head">
		<div>
			<h2>Storage &amp; Cleanup</h2>
			<p>Track Supabase Storage usage (1 GB Free quota) and remove old or duplicate orphan files.</p>
		</div>
		<div class="storage-card__actions">
			<Button variant="secondary" size="sm" loading={scanningStorage} onclick={scanUnusedStorage}>
				<ArrowsClockwise size={15} weight="bold" />
				<span>{storageScanned ? 'Rescan' : 'Scan Unused Files'}</span>
			</Button>
			{#if unusedFiles.length > 0}
				<Button variant="danger" size="sm" loading={cleaningStorage} onclick={cleanUnusedStorage}>
					<Trash size={15} />
					<span>Clean ({unusedFiles.length})</span>
				</Button>
			{/if}
		</div>
	</div>

	{#if loadingStorageUsage}
		<Skeleton height="3.2rem" radius="var(--radius-sm)" />
	{:else if storageUsage}
		<div class="storage-meter">
			<div class="storage-meter__top">
				<span class="storage-meter__label">
					<HardDrives size={15} />
					<strong>{formatBytes(storageUsage.totalBytes)}</strong>
					<span>of 1 GB used ({storagePercent < 0.1 && storageUsage.totalBytes > 0 ? '<0.1' : storagePercent.toFixed(1)}%)</span>
				</span>
				<span class="storage-meter__files">
					{storageUsage.totalFiles} files · {formatBytes(storageUsage.artworkBytes)} artworks · {formatBytes(storageUsage.labBytes)} lab
				</span>
			</div>
			<div
				class="storage-meter__track"
				role="progressbar"
				aria-label="Supabase storage quota used"
				aria-valuenow={Number(storagePercent.toFixed(1))}
				aria-valuemin={0}
				aria-valuemax={100}
			>
				<div
					class={[
						'storage-meter__fill',
						storageTone === 'warning' && 'storage-meter__fill--warning',
						storageTone === 'danger' && 'storage-meter__fill--danger'
					]}
					style:width="{storageUsage.totalBytes > 0 ? Math.max(1.5, storagePercent) : 0}%"
				></div>
			</div>
		</div>
	{/if}

	{#if storageScanned}
		{#if unusedFiles.length === 0}
			<Alert tone="success">All files in Storage are actively used. No orphan files found.</Alert>
		{:else}
			<div class="storage-summary">
				<Badge tone="warning">{unusedFiles.length} unused · {formatBytes(unusedTotalBytes)}</Badge>
				<ul class="orphan-list">
					{#each unusedFiles.slice(0, 12) as file (file.path)}
						<li>
							<code>{file.path}</code>
							<span>{formatBytes(file.size)}</span>
						</li>
					{/each}
					{#if unusedFiles.length > 12}
						<li class="orphan-more">+ {unusedFiles.length - 12} more files</li>
					{/if}
				</ul>
			</div>
		{/if}
	{/if}
</section>

<style>
	.dash-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 1rem;
	}

	.dash-head h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		margin-bottom: 0.25rem;
	}

	.dash-head p {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.dash-actions {
		display: flex;
		flex-wrap: wrap;
		gap: 0.6rem;
	}

	.stat-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 0.6rem;
	}

	.stat-card {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
		padding: 0.9rem 0.75rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		min-width: 0;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--color-primary);
			transform: translateY(-2px);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.stat-card:hover {
			transform: none;
		}
	}

	.stat-card__icon {
		color: var(--color-primary);
		margin-bottom: 0.15rem;
	}

	.stat-card__value {
		font-family: var(--font-display);
		font-size: var(--text-xl);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
	}

	.stat-card__label {
		font-size: var(--text-xs);
		line-height: 1.25;
		color: var(--text-muted);
	}

	@media (min-width: 640px) {
		.stat-grid {
			gap: 0.9rem;
		}

		.stat-card {
			gap: 0.45rem;
			padding: 1.25rem;
			border-radius: var(--radius-lg);
		}

		.stat-card__icon {
			margin-bottom: 0.25rem;
		}

		.stat-card__value {
			font-size: var(--text-2xl);
		}

		.stat-card__label {
			font-size: var(--text-sm);
		}
	}

	.attention-grid {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
		gap: 0.9rem;
	}

	.attention-card {
		padding: 1.15rem 1.25rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.attention-card__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.attention-card h2 {
		font-size: var(--text-base);
		font-weight: 600;
	}

	.attention-list {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.attention-link {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		min-height: 44px;
		padding: 0.45rem 0.75rem;
		border-radius: var(--radius-sm);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		font-size: var(--text-sm);
		color: var(--text-primary);
		transition: border-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--color-primary);
			color: var(--color-primary);
		}
	}

	.title--untitled {
		font-style: italic;
		color: var(--text-muted);
	}

	.storage-card {
		padding: 1.25rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.storage-card__head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.9rem;
	}

	.storage-card__head h2 {
		font-size: var(--text-base);
		font-weight: 600;
		margin-bottom: 0.2rem;
	}

	.storage-card__head p {
		font-size: var(--text-xs);
		color: var(--text-muted);
		max-width: 58ch;
	}

	.storage-card__actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
	}

	.storage-summary {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.65rem;
	}

	.storage-meter {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		padding: 0.85rem 0.95rem;
		border-radius: var(--radius-sm);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
	}

	.storage-meter__top {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.45rem 1rem;
		font-size: var(--text-xs);
	}

	.storage-meter__label {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}

	.storage-meter__label strong {
		color: var(--text-primary);
		font-weight: 600;
	}

	.storage-meter__files {
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}

	.storage-meter__track {
		width: 100%;
		height: 7px;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		overflow: hidden;
	}

	.storage-meter__fill {
		height: 100%;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary);
		transition: width var(--duration-base) var(--ease-out);
	}

	.storage-meter__fill--warning {
		background-color: var(--color-warning);
	}

	.storage-meter__fill--danger {
		background-color: var(--color-danger);
	}

	.orphan-list {
		width: 100%;
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.orphan-list li {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.45rem 0.7rem;
		border-radius: var(--radius-xs);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.orphan-list code {
		font-family: ui-monospace, monospace;
		color: var(--text-secondary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.orphan-more {
		justify-content: center;
		font-style: italic;
	}
</style>
