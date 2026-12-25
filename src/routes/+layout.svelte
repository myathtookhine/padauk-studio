<script lang="ts">
	import '$styles/tokens.css';
	import '$styles/global.css';
	import { browser, dev } from '$app/environment';
	import { goto, onNavigate } from '$app/navigation';
	import { page } from '$app/state';
	import StudioHeader from '$components/StudioHeader.svelte';
	import StudioFooter from '$components/StudioFooter.svelte';
	import FloatingNav from '$components/FloatingNav.svelte';
	import OfflineOverlay from '$components/OfflineOverlay.svelte';
	import ArtworkFlyerOverlay from '$components/ArtworkFlyerOverlay.svelte';
	import Toast from '$components/ui/Toast.svelte';
	import ConfirmDialog from '$components/ui/ConfirmDialog.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { galleryView } from '$lib/stores/galleryView.svelte';
	import { artworkTransition } from '$lib/stores/artworkTransition.svelte';
	import { studioFeatures } from '$lib/stores/studioFeatures.svelte';
	import { trackPageView } from '$lib/utils/analytics';

	let { children } = $props();

	$effect(() => {
		if (!browser || !('serviceWorker' in navigator)) return;
		if (dev) {
			// Clean up any stale dev-mode service workers & caches that can hang Vite HMR/loads
			navigator.serviceWorker
				.getRegistrations()
				.then((regs) => {
					for (const reg of regs) {
						void reg.unregister();
					}
				})
				.catch(() => {});
			if ('caches' in window) {
				caches
					.keys()
					.then((keys) => {
						for (const key of keys) {
							if (key.startsWith('padauk-studio-')) {
								void caches.delete(key);
							}
						}
					})
					.catch(() => {});
			}
			return;
		}
		navigator.serviceWorker.register('/service-worker.js', { scope: '/' }).catch(() => {});
	});

	onNavigate((navigation) => {
		const fromPath = navigation.from?.url.pathname ?? '';
		const toPath = navigation.to?.url.pathname ?? '';
		const isBackFromDetail = fromPath.startsWith('/artworks/') && toPath === '/';
		if (!isBackFromDetail) return;
		if (artworkTransition.active) return;
		if (typeof document === 'undefined' || !('startViewTransition' in document)) return;
		if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

		return new Promise((resolve) => {
			document.documentElement.dataset.navTransition = 'detail-back';
			const transition = (
				document as Document & {
					startViewTransition: (cb: () => Promise<void>) => { finished: Promise<void> };
				}
			).startViewTransition(async () => {
				resolve();
				await navigation.complete;
			});
			transition.finished.finally(() => {
				delete document.documentElement.dataset.navTransition;
			});
		});
	});

	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));
	const isHome = $derived(page.url.pathname === '/');
	const isArtworkDetail = $derived(page.url.pathname.startsWith('/artworks/'));
	const isHallMode = $derived(isHome && (galleryView.mode === 'hall' || galleryView.mode === 'studio'));
	const hasBottomNav = $derived(page.url.pathname !== '/admin/login');

	const siteOrigin = $derived(
		page.url.origin.startsWith('https://') ? page.url.origin : studioConfig.siteUrl
	);
	const canonicalUrl = $derived(`${siteOrigin}${page.url.pathname === '/' ? '/' : page.url.pathname}`);
	const defaultOgImage = $derived(`${siteOrigin}${studioConfig.ogImagePath}`);

	const seo = $derived.by(() => {
		const routeSeo = page.data?.seo as
			| {
					title?: string;
					description?: string;
					image?: string;
					imageWidth?: number;
					imageHeight?: number;
					imageAlt?: string;
					type?: 'website' | 'article';
			  }
			| null
			| undefined;

		if (routeSeo?.title) {
			return {
				title: routeSeo.title,
				description: routeSeo.description || studioConfig.ogDescription,
				image: routeSeo.image || defaultOgImage,
				imageWidth: routeSeo.image ? routeSeo.imageWidth : 1200,
				imageHeight: routeSeo.image ? routeSeo.imageHeight : 630,
				imageAlt: routeSeo.imageAlt || routeSeo.title,
				type: routeSeo.type || 'article'
			};
		}

		const pathname = page.url.pathname;
		if (pathname === '/lab') {
			return {
				title: `Lab — ${studioConfig.name}`,
				description: `Online projects, web apps, and creative coding experiments from ${studioConfig.name}.`,
				image: defaultOgImage,
				imageWidth: 1200,
				imageHeight: 630,
				imageAlt: `${studioConfig.name} — Creative Lab`,
				type: 'website' as const
			};
		}

		if (pathname === '/products') {
			return {
				title: `Products — ${studioConfig.name}`,
				description: `Prints, editions, and studio products from ${studioConfig.name}.`,
				image: defaultOgImage,
				imageWidth: 1200,
				imageHeight: 630,
				imageAlt: `${studioConfig.name} — Products`,
				type: 'website' as const
			};
		}

		if (pathname === '/about') {
			return {
				title: `About — ${studioConfig.name}`,
				description: studioConfig.ogDescription,
				image: defaultOgImage,
				imageWidth: 1200,
				imageHeight: 630,
				imageAlt: `About ${studioConfig.name}`,
				type: 'website' as const
			};
		}

		return {
			title: `${studioConfig.name} — ${studioConfig.description}`,
			description: studioConfig.ogDescription,
			image: defaultOgImage,
			imageWidth: 1200,
			imageHeight: 630,
			imageAlt: `${studioConfig.name} — ${studioConfig.description}`,
			type: 'website' as const
		};
	});

	$effect(() => {
		studioFeatures.load();
	});

	$effect(() => {
		const pathname = page.url.pathname;
		if (!pathname.startsWith('/admin')) {
			trackPageView(pathname);
		}
	});

	function handleWindowKeydown(event: KeyboardEvent) {
		if (isAdmin || event.repeat) return;
		if (!event.altKey || !event.shiftKey || event.ctrlKey || event.metaKey) return;
		if (event.code !== 'KeyA' && event.key.toLowerCase() !== 'a') return;

		const target = event.target as HTMLElement | null;
		if (
			target &&
			(target.tagName === 'INPUT' ||
				target.tagName === 'TEXTAREA' ||
				target.tagName === 'SELECT' ||
				target.isContentEditable)
		) {
			return;
		}

		event.preventDefault();
		goto('/admin');
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<svelte:head>
	<title>{seo.title}</title>
	<meta name="description" content={seo.description} />
	{#if isAdmin}
		<meta name="robots" content="noindex, nofollow" />
	{:else}
		<link rel="canonical" href={canonicalUrl} />
		<meta property="og:site_name" content={studioConfig.name} />
		<meta property="og:type" content={seo.type} />
		<meta property="og:url" content={canonicalUrl} />
		<meta property="og:title" content={seo.title} />
		<meta property="og:description" content={seo.description} />
		<meta property="og:image" content={seo.image} />
		<meta property="og:image:secure_url" content={seo.image} />
		{#if seo.image === defaultOgImage}
			<meta property="og:image:type" content="image/png" />
		{/if}
		{#if seo.imageWidth}
			<meta property="og:image:width" content={String(seo.imageWidth)} />
		{/if}
		{#if seo.imageHeight}
			<meta property="og:image:height" content={String(seo.imageHeight)} />
		{/if}
		<meta property="og:image:alt" content={seo.imageAlt} />
		<meta name="twitter:card" content="summary_large_image" />
		<meta name="twitter:title" content={seo.title} />
		<meta name="twitter:description" content={seo.description} />
		<meta name="twitter:image" content={seo.image} />
		<meta name="twitter:image:alt" content={seo.imageAlt} />
	{/if}
</svelte:head>

<div class={['app-shell', !isAdmin && 'app-shell--public']}>
	{#if !isAdmin}
		<StudioHeader hideOnMobile={isArtworkDetail} glass={isHallMode} />
	{/if}
	<div class="app-shell__content">
		{@render children()}
	</div>
	{#if !isHome}
		<StudioFooter narrow={isAdmin} {hasBottomNav} />
	{/if}
</div>

{#if !isAdmin}
	<FloatingNav glass={isHallMode} />
{/if}

<ArtworkFlyerOverlay />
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

	:global(html[data-nav-transition='detail-back']::view-transition-old(root)) {
		animation: detailSlideOut 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	:global(html[data-nav-transition='detail-back']::view-transition-new(root)) {
		animation: detailRevealIn 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
	}

	@media (max-width: 767px) {
		:global(html[data-nav-transition='detail-back']::view-transition-old(root)) {
			animation: detailSlideDown 280ms cubic-bezier(0.22, 1, 0.36, 1) both;
		}
	}

	@keyframes detailSlideDown {
		from {
			opacity: 1;
			transform: translate3d(0, 0, 0);
		}
		to {
			opacity: 0;
			transform: translate3d(0, 64px, 0);
		}
	}

	@keyframes detailSlideOut {
		from {
			opacity: 1;
			transform: translate3d(0, 0, 0);
		}
		to {
			opacity: 0;
			transform: translate3d(36px, 0, 0);
		}
	}

	@keyframes detailRevealIn {
		from {
			opacity: 0.45;
			transform: scale(0.985);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}
</style>
