<script lang="ts">
	import ArtworkEditor from '$components/admin/ArtworkEditor.svelte';
	import { getSupabase } from '$lib/supabase';
	import type { Category } from '$types/studio';

	let categories = $state<Category[]>([]);

	$effect(() => {
		loadCategories();
	});

	async function loadCategories() {
		const supabase = getSupabase();
		if (!supabase) return;
		const { data } = await supabase.from('categories').select('*').order('sort_order');
		categories = (data as Category[]) ?? [];
	}
</script>

<ArtworkEditor {categories} />
