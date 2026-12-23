<script lang="ts">
	import '$styles/tokens.css';
	import '$styles/global.css';
	import { page } from '$app/state';
	import StudioHeader from '$components/StudioHeader.svelte';
	import StudioFooter from '$components/StudioFooter.svelte';
	import FloatingNav from '$components/FloatingNav.svelte';
	import OfflineOverlay from '$components/OfflineOverlay.svelte';
	import Toast from '$components/ui/Toast.svelte';
	import ConfirmDialog from '$components/ui/ConfirmDialog.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { trackPageView } from '$lib/utils/analytics';

	let { children } = $props();

	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));
	const hasBottomNav = $derived(page.url.pathname !== '/admin/login');

	$effect(() => {
		const pathname = page.url.pathname;
		if (!pathname.startsWith('/admin')) {
			trackPageView(pathname);
		}
	});
</script>

<svelte:head>
	<title>{studioConfig.name}</title>
	<meta name="description" content="{studioConfig.name} — {studioConfig.description}" />
</svelte:head>

<div class={['app-shell', !isAdmin && 'app-shell--public']}>
	{#if !isAdmin}
		<StudioHeader />
	{/if}
	<div class="app-shell__content">
		{@render children()}
	</div>
	<StudioFooter narrow={isAdmin} {hasBottomNav} />
</div>

{#if !isAdmin}
	<FloatingNav />
{/if}

<OfflineOverlay />
<Toast />
<ConfirmDialog />

<style>
	.app-shell {
		min-height: 100dvh;
		display: flex;
		flex-direction: column;
	}

	.app-shell__content {
		flex: 1;
	}
</style>
