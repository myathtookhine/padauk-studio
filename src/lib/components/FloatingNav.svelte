<script lang="ts">
	import { page } from '$app/state';
	import { getPublicNavItems } from '$lib/config/public-nav';

	const pathname = $derived(page.url.pathname);
	const navItems = $derived(getPublicNavItems());
</script>

<nav class="bottom-nav" aria-label="Primary navigation">
	{#each navItems as item (item.href)}
		<a
			href={item.href}
			class={['bottom-nav__item', item.match(pathname) && 'bottom-nav__item--active']}
			aria-current={item.match(pathname) ? 'page' : undefined}
		>
			<span class="bottom-nav__icon" aria-hidden="true">
				<item.icon size={22} weight={item.match(pathname) ? 'fill' : 'regular'} />
			</span>
			<span class="bottom-nav__label">{item.label}</span>
		</a>
	{/each}
</nav>

<style>
	.bottom-nav {
		position: fixed;
		left: 0;
		right: 0;
		bottom: 0;
		z-index: 40;
		display: flex;
		align-items: stretch;
		height: calc(64px + env(safe-area-inset-bottom));
		padding-bottom: env(safe-area-inset-bottom);
		background-color: var(--bg-surface);
		border-top: 1px solid var(--border-subtle);
	}

	@media (min-width: 768px) {
		.bottom-nav {
			display: none;
		}
	}

	.bottom-nav__item {
		position: relative;
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 0.2rem;
		min-width: 0;
		color: var(--text-secondary);
		transition: color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
		}
	}

	.bottom-nav__item--active {
		color: var(--text-primary);
	}

	.bottom-nav__item--active::before {
		content: '';
		position: absolute;
		top: 0;
		left: 16%;
		right: 16%;
		height: 2px;
		background-color: var(--color-primary);
	}

	.bottom-nav__icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
		flex-shrink: 0;
	}

	.bottom-nav__label {
		font-size: var(--text-xs);
		font-weight: 500;
		line-height: 1.2;
		white-space: nowrap;
	}
</style>
