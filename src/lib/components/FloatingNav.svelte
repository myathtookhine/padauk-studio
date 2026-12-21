<script lang="ts">
	import { page } from '$app/state';
	import House from 'phosphor-svelte/lib/House';
	import Flask from 'phosphor-svelte/lib/Flask';
	import Info from 'phosphor-svelte/lib/Info';
	import Translate from 'phosphor-svelte/lib/Translate';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';

	const pathname = $derived(page.url.pathname);

	const navItems = $derived([
		{
			href: '/',
			label: i18n.t.nav.artworks,
			icon: House,
			match: (p: string) => p === '/' || p.startsWith('/artworks')
		},
		...(studioConfig.features.lab
			? [
					{
						href: '/lab',
						label: i18n.t.nav.lab,
						icon: Flask,
						match: (p: string) => p.startsWith('/lab')
					}
				]
			: []),
		{
			href: '/about',
			label: i18n.t.nav.about,
			icon: Info,
			match: (p: string) => p.startsWith('/about')
		}
	]);
</script>

<nav class="floating-nav" aria-label="Primary navigation">
	<div class="pill">
		{#each navItems as item (item.href)}
			<a
				href={item.href}
				class={['pill__item', item.match(pathname) && 'pill__item--active']}
				aria-current={item.match(pathname) ? 'page' : undefined}
				aria-label={item.label}
			>
				<span class="pill__icon" aria-hidden="true">
					<item.icon size={21} weight={item.match(pathname) ? 'fill' : 'regular'} />
				</span>
				<span class="pill__label">{item.label}</span>
			</a>
		{/each}
	</div>

	{#if studioConfig.features.bilingual}
		<button
			type="button"
			class="lang-btn"
			aria-label="Toggle language"
			title={i18n.locale === 'en' ? 'Switch to Myanmar' : 'Switch to English'}
			onclick={() => i18n.toggle()}
		>
			<Translate size={18} weight="regular" />
			<span>{i18n.locale.toUpperCase()}</span>
		</button>
	{/if}
</nav>

<style>
	.floating-nav {
		position: fixed;
		left: 50%;
		bottom: max(1rem, env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 40;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		width: max-content;
		max-width: calc(100vw - 1.5rem);
	}

	.pill {
		display: inline-flex;
		align-items: center;
		gap: 0.25rem;
		padding: 0.35rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-glass);
		backdrop-filter: blur(18px);
		-webkit-backdrop-filter: blur(18px);
		border: 1px solid var(--border-default);
		box-shadow: var(--shadow-pill);
	}

	.pill__item {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-width: 44px;
		height: 42px;
		padding: 0 0.75rem;
		border-radius: var(--radius-pill);
		color: var(--text-muted);
		font-size: var(--text-sm);
		font-weight: 500;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
		}
	}

	.pill__icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 21px;
		height: 21px;
		flex-shrink: 0;
	}

	.pill__item--active {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);
		font-weight: 600;

		&:hover {
			color: var(--color-primary-ink);
		}
	}

	.pill__label {
		display: none;
	}

	@media (min-width: 640px) {
		.pill__item {
			padding: 0 1rem;
		}

		.pill__label {
			display: inline;
		}
	}

	.lang-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		height: 50px;
		padding: 0 0.9rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-glass);
		backdrop-filter: blur(18px);
		-webkit-backdrop-filter: blur(18px);
		border: 1px solid var(--border-default);
		box-shadow: var(--shadow-pill);
		color: var(--text-secondary);
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.04em;
		flex-shrink: 0;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--color-primary);
			border-color: var(--border-strong);
		}
	}
</style>
