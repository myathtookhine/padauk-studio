<script lang="ts">
	import { page } from '$app/state';
	import Translate from 'phosphor-svelte/lib/Translate';
	import BrandLogo from '$components/BrandLogo.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { getPublicNavItems } from '$lib/config/public-nav';
	import { i18n } from '$lib/i18n/index.svelte';

	interface Props {
		hideOnMobile?: boolean;
		glass?: boolean;
	}

	let { hideOnMobile = false, glass = false }: Props = $props();

	const pathname = $derived(page.url.pathname);
	const navItems = $derived(getPublicNavItems());
	const nextLocale = $derived(i18n.locale === 'en' ? 'my' : 'en');
	const nextLocaleLabel = $derived(i18n.locale === 'en' ? 'မြန်မာ' : 'English');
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
					>
						{item.label}
					</a>
				{/each}
			</nav>

			{#if studioConfig.features.bilingual}
				<button
					type="button"
					class="lang-btn"
					aria-label="Switch language to {nextLocaleLabel}"
					onclick={() => i18n.toggle()}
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
		background-color: rgba(30, 30, 30, 0.84);
		backdrop-filter: blur(18px) saturate(150%);
		-webkit-backdrop-filter: blur(18px) saturate(150%);
		border-bottom: 1px solid rgba(255, 255, 255, 0.1);
		box-shadow: inset 0 -1px 0 rgba(255, 255, 255, 0.04);
	}

	.site-header--glass {
		position: fixed;
		left: 0;
		right: 0;
		background: rgba(20, 20, 20, 0.48);
		backdrop-filter: blur(22px) saturate(170%);
		-webkit-backdrop-filter: blur(22px) saturate(170%);
		border-bottom: 1px solid rgba(255, 255, 255, 0.15);
		box-shadow:
			0 8px 30px rgba(0, 0, 0, 0.3),
			inset 0 1px 0 rgba(255, 255, 255, 0.08);
	}

	.site-header--glass .lang-btn {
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
		max-width: var(--container-max);
		margin: 0 auto;
		height: var(--nav-height);
		padding: 0 1rem;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	@media (min-width: 1024px) {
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

	.lang-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.4rem;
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
</style>
