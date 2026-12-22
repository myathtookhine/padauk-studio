<script lang="ts">
	import Images from 'phosphor-svelte/lib/Images';
	import Tag from 'phosphor-svelte/lib/Tag';
	import Flask from 'phosphor-svelte/lib/Flask';
	import DownloadSimple from 'phosphor-svelte/lib/DownloadSimple';
	import Plus from 'phosphor-svelte/lib/Plus';
	import Button from '$components/ui/Button.svelte';
	import { getSupabase } from '$lib/supabase';
	import { toast } from '$lib/stores/toast.svelte';

	let stats = $state({ artworks: 0, categories: 0, lab: 0 });
	let exporting = $state(false);

	$effect(() => {
		loadStats();
	});

	async function loadStats() {
		const supabase = getSupabase();
		if (!supabase) return;

		const [artRes, catRes, labRes] = await Promise.all([
			supabase.from('artworks').select('id', { count: 'exact', head: true }),
			supabase.from('categories').select('id', { count: 'exact', head: true }),
			supabase.from('lab_items').select('id', { count: 'exact', head: true })
		]);

		stats = {
			artworks: artRes.count ?? 0,
			categories: catRes.count ?? 0,
			lab: labRes.count ?? 0
		};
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
</script>

<section class="dash-head">
	<div>
		<h1>Overview</h1>
		<p>Manage your artworks, lab showcases, and cloud backup.</p>
	</div>
	<div class="dash-actions">
		<Button href="/admin/artworks" variant="primary" size="sm">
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
		<span class="stat-card__value">{stats.artworks}</span>
		<span class="stat-card__label">Artworks</span>
	</a>

	<a href="/admin/categories" class="stat-card">
		<div class="stat-card__icon"><Tag size={22} weight="duotone" /></div>
		<span class="stat-card__value">{stats.categories}</span>
		<span class="stat-card__label">Categories</span>
	</a>

	<a href="/admin/lab" class="stat-card">
		<div class="stat-card__icon"><Flask size={22} weight="duotone" /></div>
		<span class="stat-card__value">{stats.lab}</span>
		<span class="stat-card__label">Lab Showcases</span>
	</a>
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
		grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
		gap: 0.9rem;
	}

	.stat-card {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		padding: 1.25rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		transition:
			border-color var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--color-primary);
			transform: translateY(-2px);
		}
	}

	.stat-card__icon {
		color: var(--color-primary);
		margin-bottom: 0.25rem;
	}

	.stat-card__value {
		font-family: var(--font-display);
		font-size: var(--text-2xl);
		font-weight: 700;
	}

	.stat-card__label {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}
</style>
