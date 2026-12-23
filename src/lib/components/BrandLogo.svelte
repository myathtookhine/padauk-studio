<script lang="ts">
	import { studioConfig } from '$lib/config/studio.config';

	interface Props {
		variant?: 'white' | 'gold';
		showWordmark?: boolean;
		hideWordmarkOnMobile?: boolean;
		size?: 'sm' | 'md' | 'lg';
	}

	let {
		variant = 'white',
		showWordmark = true,
		hideWordmarkOnMobile = false,
		size = 'md'
	}: Props = $props();

	const fill = $derived(variant === 'gold' ? '#FAB304' : '#FFFFFF');
</script>

<span class="brand brand--{size}">
	<svg
		class="brand__mark"
		xmlns="http://www.w3.org/2000/svg"
		viewBox="0 0 714 380"
		fill="none"
		aria-hidden="true"
	>
		<path d="M0 0H543V121H210V380H0V0Z" {fill} />
		<path d="M593 0H714V380H259V170H593V0Z" {fill} />
	</svg>
	{#if showWordmark}
		<span class={['brand__title', hideWordmarkOnMobile && 'brand__title--hide-mobile']}>
			{studioConfig.name}
		</span>
	{/if}
</span>

<style>
	.brand {
		display: inline-flex;
		align-items: center;
		gap: 0.65rem;
		user-select: none;
	}

	.brand__mark {
		display: block;
		flex-shrink: 0;
	}

	.brand__title {
		font-family: var(--font-display);
		font-weight: 600;
		letter-spacing: -0.025em;
		color: var(--text-primary);
		line-height: 1;
		white-space: nowrap;
	}

	.brand__title--hide-mobile {
		display: none;
	}

	@media (min-width: 640px) {
		.brand__title--hide-mobile {
			display: inline;
		}
	}

	.brand--sm .brand__mark {
		height: 16px;
		width: auto;
	}
	.brand--sm .brand__title {
		font-size: 0.95rem;
	}

	.brand--md .brand__mark {
		height: 20px;
		width: auto;
	}
	.brand--md .brand__title {
		font-size: 1.125rem;
	}

	.brand--lg .brand__mark {
		height: 22px;
		width: auto;
	}
	.brand--lg .brand__title {
		font-size: var(--text-sm);
	}

	@media (min-width: 640px) {
		.brand--lg .brand__mark {
			height: 26px;
		}
		.brand--lg .brand__title {
			font-size: var(--text-sm);
		}
	}
</style>
