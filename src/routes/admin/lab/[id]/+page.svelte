<script lang="ts">
	import { page } from '$app/state';
	import LabEditor from '$components/admin/LabEditor.svelte';
	import Alert from '$components/ui/Alert.svelte';
	import Button from '$components/ui/Button.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import { getSupabase } from '$lib/supabase';
	import type { LabItem } from '$types/studio';

	const id = $derived(page.params.id);
	let item = $state<LabItem | null>(null);
	let loading = $state(true);
	let loadError = $state('');

	$effect(() => {
		load(id);
	});

	async function load(itemId: string | undefined) {
		if (!itemId) {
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
		const { data, error } = await supabase.from('lab_items').select('*').eq('id', itemId).maybeSingle();
		if (error) loadError = error.message;
		item = (data as LabItem) ?? null;
		loading = false;
	}
</script>

{#if loading}
	<div class="loading-wrap">
		<Skeleton height="36px" width="220px" />
		<Skeleton height="380px" radius="var(--radius-lg)" />
	</div>
{:else if loadError}
	<Alert tone="danger" title="Could not load project">
		{loadError}
		{#snippet action()}
			<Button variant="secondary" size="sm" onclick={() => load(id)}>Try again</Button>
		{/snippet}
	</Alert>
{:else if !item}
	<Alert tone="warning" title="Project not found">
		This Lab project may have been deleted.
		{#snippet action()}
			<Button href="/admin/lab" variant="secondary" size="sm">Back to Lab</Button>
		{/snippet}
	</Alert>
{:else}
	<LabEditor {item} />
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
