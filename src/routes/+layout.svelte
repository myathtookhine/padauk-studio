<script lang="ts">
	import '$styles/tokens.css';
	import '$styles/global.css';
	import { page } from '$app/state';
	import StudioHeader from '$components/StudioHeader.svelte';
	import FloatingNav from '$components/FloatingNav.svelte';
	import Toast from '$components/ui/Toast.svelte';
	import { studioConfig } from '$lib/config/studio.config';

	let { children } = $props();

	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));
</script>

<svelte:head>
	<title>{studioConfig.name}</title>
	<meta name="description" content="{studioConfig.name} — {studioConfig.description}" />
</svelte:head>

<div class="app-shell">
	{#if !isAdmin}
		<StudioHeader />
	{/if}
	{@render children()}
</div>

{#if !isAdmin}
	<FloatingNav />
{/if}

<Toast />

<style>
	.app-shell {
		min-height: 100dvh;
		padding-bottom: 5.5rem;
	}
</style>
