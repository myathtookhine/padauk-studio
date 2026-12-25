<script lang="ts">
	import { browser } from '$app/environment';
	import { page } from '$app/state';
	import Translate from 'phosphor-svelte/lib/Translate';
	import CornersOut from 'phosphor-svelte/lib/CornersOut';
	import CornersIn from 'phosphor-svelte/lib/CornersIn';
	import BrandLogo from '$components/BrandLogo.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { getPublicNavItems } from '$lib/config/public-nav';
	import { i18n } from '$lib/i18n/index.svelte';
	import { playUiClick } from '$lib/utils/sound';

	interface Props {
		hideOnMobile?: boolean;
		glass?: boolean;
	}

	let { hideOnMobile = false, glass = false }: Props = $props();

	const pathname = $derived(page.url.pathname);
	const navItems = $derived(getPublicNavItems());
	const nextLocale = $derived(i18n.locale === 'en' ? 'my' : 'en');
	const nextLocaleLabel = $derived(i18n.locale === 'en' ? 'မြန်မာ' : 'English');

	let canFullscreen = $state(false);
	let isFullscreen = $state(false);

	$effect(() => {
		if (!browser) return;
		const doc = document as Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null };
		canFullscreen = Boolean(document.fullscreenEnabled || doc.webkitFullscreenEnabled);
		const sync = () => {
			isFullscreen = Boolean(document.fullscreenElement || doc.webkitFullscreenElement);
		};
		sync();
		document.addEventListener('fullscreenchange', sync);
		document.addEventListener('webkitfullscreenchange', sync);
		return () => {
			document.removeEventListener('fullscreenchange', sync);
			document.removeEventListener('webkitfullscreenchange', sync);
		};
	});

	async function toggleFullscreen() {
		if (!browser || !canFullscreen) return;
		playUiClick();
		const doc = document as Document & {
			webkitExitFullscreen?: () => Promise<void>;
			webkitFullscreenElement?: Element | null;
		};
		const root = document.documentElement as HTMLElement & {
			webkitRequestFullscreen?: () => Promise<void>;
		};
		try {
			if (document.fullscreenElement || doc.webkitFullscreenElement) {
				if (document.exitFullscreen) {
					await document.exitFullscreen();
				} else if (doc.webkitExitFullscreen) {
					await doc.webkitExitFullscreen();
				}
			} else if (root.requestFullscreen) {
				await root.requestFullscreen();
			} else if (root.webkitRequestFullscreen) {
				await root.webkitRequestFullscreen();
			}
		} catch {
			// Ignore fullscreen rejection
		}
	}
</script>

<header
	class={[
		'site-header',
		hideOnMobile && 'site-header--hide-mobile',
		glass && 'site-header--glass'
	]}
>
	<div class="site-header__inner">
		<a href="/" class="site-header__brand" aria-label="{studioConfig.name} Home">
			<BrandLogo variant="white" size="lg" />
		</a>

		<div class="site-header__right">
			<nav class="header-nav" aria-label="Primary navigation">
				{#each navItems as item (item.href)}
					<a
						href={item.href}
						class={['header-nav__link', item.match(pathname) && 'header-nav__link--active']}
						aria-current={item.match(pathname) ? 'page' : undefined}
						onclick={() => {
							if (!item.match(pathname)) playUiClick();
						}}
					>
						{item.label}
					</a>
				{/each}
			</nav>

			{#if canFullscreen}
				<button
					type="button"
					class="fullscreen-btn"
					aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
					aria-pressed={isFullscreen}
					title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
					onclick={toggleFullscreen}
				>
					{#if isFullscreen}
						<CornersIn size={18} weight="regular" />
					{:else}
						<CornersOut size={18} weight="regular" />
					{/if}
				</button>
			{/if}

			{#if studioConfig.features.bilingual}
				<button
					type="button"
					class="lang-btn"
					aria-label="Switch language to {nextLocaleLabel}"
					onclick={() => {
						playUiClick();
						i18n.toggle();
					}}
				>
					<Translate size={17} weight="regular" />
					<span lang={nextLocale}>{nextLocaleLabel}</span>
				</button>
			{/if}
		</div>
	</div>
</header>

<style>
	.site-header {
		position: sticky;
		top: 0;
		z-index: 30;
		padding-top: env(safe-area-inset-top);
		background-color: rgba(30, 30, 30, 0.84);
		backdrop-filter: blur(18px) saturate(150%);
		-webkit-backdrop-filter: blur(18px) saturate(150%);
	}

	.site-header--glass {
		position: fixed;
		left: 0;
		right: 0;
		background: transparent;
		backdrop-filter: none;
		-webkit-backdrop-filter: none;
	}

	.site-header--glass .lang-btn,
	.site-header--glass .fullscreen-btn {
		background: rgba(255, 255, 255, 0.09);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border-color: rgba(255, 255, 255, 0.18);
		color: var(--text-primary);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.12);
	}

	.site-header--hide-mobile {
		display: none;
	}

	@media (min-width: 768px) {
		.site-header--hide-mobile {
			display: block;
		}
	}

	.site-header__inner {
		max-width: none;
		margin: 0 auto;
		height: var(--nav-height);
		padding: 0 1rem;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	@media (min-width: 768px) {
		.site-header__inner {
			padding: 0 1.75rem;
		}
	}

	.site-header__brand {
		display: inline-flex;
		align-items: center;
		min-height: 44px;
	}

	.site-header__right {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.header-nav {
		display: none;
		align-items: center;
		gap: 0.35rem;
	}

	@media (min-width: 768px) {
		.header-nav {
			display: flex;
		}
	}

	.header-nav__link {
		position: relative;
		display: inline-flex;
		align-items: center;
		height: 44px;
		padding: 0 0.75rem;
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-secondary);
		white-space: nowrap;
		transition: color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
		}
	}

	.header-nav__link--active {
		color: var(--text-primary);
		font-weight: 600;
	}

	.header-nav__link--active::after {
		content: '';
		position: absolute;
		left: 0.75rem;
		right: 0.75rem;
		bottom: 4px;
		height: 2px;
		background-color: var(--color-primary);
		border-radius: 2px;
	}

	.fullscreen-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		border-radius: 9999px;
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		color: var(--text-secondary);
		flex-shrink: 0;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
			border-color: var(--border-strong);
		}
	}

	.lang-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-width: 44px;
		min-height: 44px;
		padding: 0 0.85rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		color: var(--text-secondary);
		font-size: var(--text-sm);
		font-weight: 500;
		white-space: nowrap;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
			border-color: var(--border-strong);
		}
	}

	.lang-btn span[lang='my'] {
		font-family: var(--font-body);
		letter-spacing: 0;
		line-height: 1.4;
	}
</style>
