<script lang="ts">
	import { page } from '$app/state';
	import { getPublicNavItems } from '$lib/config/public-nav';
	import { playUiClick } from '$lib/utils/sound';

	interface Props {
		glass?: boolean;
	}

	let { glass = false }: Props = $props();

	const pathname = $derived(page.url.pathname);
	const navItems = $derived(getPublicNavItems());
</script>

<nav class={['bottom-nav', glass && 'bottom-nav--glass']} aria-label="Primary navigation">
	{#each navItems as item (item.href)}
		<a
			href={item.href}
			class={['bottom-nav__item', item.match(pathname) && 'bottom-nav__item--active']}
			aria-current={item.match(pathname) ? 'page' : undefined}
			onclick={() => {
				if (!item.match(pathname)) playUiClick();
			}}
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
		background: rgba(30, 30, 30, 0.8);
		backdrop-filter: blur(20px) saturate(160%);
		-webkit-backdrop-filter: blur(20px) saturate(160%);
		border-top: 1px solid rgba(255, 255, 255, 0.12);
		box-shadow:
			0 -8px 24px rgba(0, 0, 0, 0.28),
			inset 0 1px 0 rgba(255, 255, 255, 0.08);
	}

	.bottom-nav--glass {
		background: rgba(20, 20, 20, 0.56);
		backdrop-filter: blur(24px) saturate(175%);
		-webkit-backdrop-filter: blur(24px) saturate(175%);
		border-top: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow:
			0 -10px 30px rgba(0, 0, 0, 0.36),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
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
		overflow: hidden;
		color: var(--text-secondary);
		transition: color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
		}
	}

	.bottom-nav__item--active {
		color: #ffd666;
	}

	/* Top light-gold indicator bar */
	.bottom-nav__item--active::before {
		content: '';
		position: absolute;
		top: 0;
		left: 20%;
		right: 20%;
		height: 2.5px;
		border-radius: 0 0 2px 2px;
		background: linear-gradient(
			90deg,
			rgba(255, 220, 115, 0.72),
			#ffd666 30%,
			#ffe496 50%,
			#ffd666 70%,
			rgba(255, 220, 115, 0.72)
		);
		box-shadow: 0 1px 10px rgba(250, 179, 4, 0.65);
		z-index: 2;
	}

	/* Realistic angled downward light-cone wash from the top bar */
	.bottom-nav__item--active::after {
		content: '';
		position: absolute;
		top: 0;
		left: 50%;
		width: min(140px, 96%);
		height: 100%;
		transform: translateX(-50%);
		pointer-events: none;
		z-index: 0;
		clip-path: polygon(22% 0%, 78% 0%, 100% 100%, 0% 100%);
		background: radial-gradient(
			ellipse 70% 82% at 50% 0%,
			rgba(255, 218, 112, 0.24) 0%,
			rgba(250, 179, 4, 0.1) 42%,
			rgba(250, 179, 4, 0.02) 72%,
			transparent 92%
		);
	}

	.bottom-nav__icon {
		position: relative;
		z-index: 1;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 22px;
		height: 22px;
		flex-shrink: 0;
	}

	.bottom-nav__item--active .bottom-nav__icon {
		filter: drop-shadow(0 0 8px rgba(255, 214, 102, 0.35));
	}

	.bottom-nav__label {
		position: relative;
		z-index: 1;
		font-size: var(--text-xs);
		font-weight: 500;
		line-height: 1.2;
		white-space: nowrap;
	}
</style>
