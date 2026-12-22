<script lang="ts">
	import { page } from '$app/state';
	import ArtworkEditor from '$components/admin/ArtworkEditor.svelte';
	import Alert from '$components/ui/Alert.svelte';
	import Button from '$components/ui/Button.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import { getSupabase } from '$lib/supabase';
	import type { Artwork, Category } from '$types/studio';

	const id = $derived(page.params.id);
	let artwork = $state<Artwork | null>(null);
	let categories = $state<Category[]>([]);
	let loading = $state(true);
	let loadError = $state('');

	$effect(() => {
		load(id);
	});

	async function load(artworkId: string | undefined) {
		if (!artworkId) {
			loading = false;
			return;
		}
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}

		loading = true;
		loadError = '';
		const [artRes, catRes] = await Promise.all([
			supabase.from('artworks').select('*').eq('id', artworkId).maybeSingle(),
			supabase.from('categories').select('*').order('sort_order')
		]);

		if (artRes.error) {
			loadError = artRes.error.message;
		}
		artwork = (artRes.data as Artwork) ?? null;
		categories = (catRes.data as Category[]) ?? [];
		loading = false;
	}
</script>

{#if loading}
	<div class="loading-wrap">
		<Skeleton height="36px" width="220px" />
		<Skeleton height="420px" radius="var(--radius-lg)" />
	</div>
{:else if loadError}
	<Alert tone="danger" title="Could not load artwork">
		{loadError}
		{#snippet action()}
			<Button variant="secondary" size="sm" onclick={() => load(id)}>Try again</Button>
		{/snippet}
	</Alert>
{:else if !artwork}
	<Alert tone="warning" title="Artwork not found">
		This artwork may have been deleted.
		{#snippet action()}
			<Button href="/admin/artworks" variant="secondary" size="sm">Back to artworks</Button>
		{/snippet}
	</Alert>
{:else}
	<ArtworkEditor {artwork} {categories} />
{/if}

<style>
	.loading-wrap {
		max-width: 720px;
		width: 100%;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}
</style>
