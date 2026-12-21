<script lang="ts">
	import '$styles/tokens.css';
	import '$styles/global.css';
	import { page } from '$app/state';
	import FloatingNav from '$components/FloatingNav.svelte';
	import Toast from '$components/ui/Toast.svelte';

	let { children } = $props();

	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));
</script>

<svelte:head>
	<title>Padauk Studio</title>
	<meta name="description" content="Padauk Studio — Independent Art Studio & Creative Lab" />
</svelte:head>

<div class="app-shell">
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
