<script lang="ts">
	import '$styles/tokens.css';
	import '$styles/global.css';
	import { page } from '$app/state';
	import StudioHeader from '$components/StudioHeader.svelte';
	import FloatingNav from '$components/FloatingNav.svelte';
	import Toast from '$components/ui/Toast.svelte';
	import ConfirmDialog from '$components/ui/ConfirmDialog.svelte';
	import { studioConfig } from '$lib/config/studio.config';

	let { children } = $props();

	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));
</script>

<svelte:head>
	<title>{studioConfig.name}</title>
	<meta name="description" content="{studioConfig.name} — {studioConfig.description}" />
</svelte:head>

<div class={['app-shell', !isAdmin && 'app-shell--public']}>
	{#if !isAdmin}
		<StudioHeader />
	{/if}
	{@render children()}
</div>

{#if !isAdmin}
	<FloatingNav />
{/if}

<Toast />
<ConfirmDialog />

<style>
	.app-shell {
		min-height: 100dvh;
		padding-bottom: 2.5rem;
	}

	.app-shell--public {
		padding-bottom: calc(64px + env(safe-area-inset-bottom) + 24px);
	}

	@media (min-width: 768px) {
		.app-shell--public {
			padding-bottom: 2.5rem;
		}
	}
</style>
