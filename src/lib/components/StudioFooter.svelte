<script lang="ts">
	import { onDestroy } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';

	interface Props {
		narrow?: boolean;
		hasBottomNav?: boolean;
	}

	let { narrow = false, hasBottomNav = true }: Props = $props();

	const ADMIN_TAP_COUNT = 5;
	const ADMIN_TAP_WINDOW_MS = 1200;

	const isAdmin = $derived(page.url.pathname.startsWith('/admin'));

	let tapCount = 0;
	let resetTimer: ReturnType<typeof setTimeout> | null = null;

	function clearTapTimer() {
		if (resetTimer !== null) {
			clearTimeout(resetTimer);
			resetTimer = null;
		}
	}

	function handleCreditTap() {
		if (isAdmin) return;

		clearTapTimer();
		tapCount += 1;

		if (tapCount >= ADMIN_TAP_COUNT) {
			tapCount = 0;
			if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
				navigator.vibrate(15);
			}
			goto('/admin');
			return;
		}

		resetTimer = setTimeout(() => {
			tapCount = 0;
			resetTimer = null;
		}, ADMIN_TAP_WINDOW_MS);
	}

	onDestroy(clearTapTimer);
</script>

<footer class={['studio-footer', narrow && 'studio-footer--narrow', hasBottomNav && 'studio-footer--bottom-nav']}>
	<div class="studio-footer__inner">
		<p>
			{#if isAdmin}
				Online Studio of Artist MHK
			{:else}
				<button
					type="button"
					class="studio-footer__credit"
					tabindex="-1"
					onclick={handleCreditTap}
				>
					Online Studio of Artist MHK
				</button>
			{/if}
		</p>
	</div>
</footer>

<style>
	.studio-footer {
		width: 100%;
		max-width: var(--container-max);
		align-self: center;
		margin-top: auto;
		margin-inline: auto;
		padding: 0 1rem;
	}

	.studio-footer--narrow {
		max-width: 960px;
	}

	.studio-footer__inner {
		padding: 1.15rem 1.1rem 1.25rem;
		border: 1px solid var(--border-subtle);
		border-bottom: none;
		border-radius: var(--radius-sm) var(--radius-sm) 0 0;
		text-align: center;
	}

	.studio-footer--bottom-nav .studio-footer__inner {
		padding-bottom: calc(64px + env(safe-area-inset-bottom) + 1.5rem);
	}

	.studio-footer p {
		font-size: var(--text-xs);
		color: var(--text-muted);
		letter-spacing: 0.02em;
	}

	.studio-footer__credit {
		font: inherit;
		color: inherit;
		letter-spacing: inherit;
		cursor: default;
		padding: 0.35rem 0.75rem;
		margin: -0.35rem -0.75rem;
		touch-action: manipulation;
		user-select: none;
		-webkit-user-select: none;
		-webkit-tap-highlight-color: transparent;
	}

	.studio-footer__credit:focus-visible {
		box-shadow: none;
	}

	@media (min-width: 768px) {
		.studio-footer {
			padding: 0 1.75rem;
		}

		.studio-footer__inner,
		.studio-footer--bottom-nav .studio-footer__inner {
			padding: 1.2rem 1.4rem 1.3rem;
		}
	}
</style>
