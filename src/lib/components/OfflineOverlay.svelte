<script lang="ts">
	import { dev } from '$app/environment';
	import WifiSlash from 'phosphor-svelte/lib/WifiSlash';
	import WifiHigh from 'phosphor-svelte/lib/WifiHigh';
	import ArrowsClockwise from 'phosphor-svelte/lib/ArrowsClockwise';
	import Translate from 'phosphor-svelte/lib/Translate';
	import BrandLogo from '$components/BrandLogo.svelte';
	import Button from '$components/ui/Button.svelte';
	import { network } from '$lib/stores/network.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';

	const ROTATE_MS = 30_000;

	let poemIndex = $state(0);

	const poems = $derived(i18n.t.offline.poems);
	const currentPoem = $derived(poems[poemIndex] ?? poems[0]);
	const nextLocaleLabel = $derived(i18n.locale === 'en' ? 'မြန်မာ' : 'English');

	$effect(() => {
		network.init();
	});

	function pickRandomIndex(exclude?: number) {
		const count = poems.length;
		if (count <= 1) return 0;
		const choices: number[] = [];
		for (let i = 0; i < count; i++) {
			if (i !== exclude) choices.push(i);
		}
		return choices[Math.floor(Math.random() * choices.length)];
	}

	$effect(() => {
		if (!network.isOffline) return;

		poemIndex = pickRandomIndex();
		const timer = setInterval(() => {
			poemIndex = pickRandomIndex(poemIndex);
		}, ROTATE_MS);

		return () => clearInterval(timer);
	});
</script>

{#if network.isOffline}
	<div class="offline-screen" role="alert" aria-live="polite">
		<header class="offline-topbar">
			<div class="offline-topbar__brand">
				<BrandLogo variant="white" size="md" hideWordmarkOnMobile />
			</div>

			{#if studioConfig.features.bilingual}
				<button
					type="button"
					class="offline-lang"
					aria-label="Switch language to {nextLocaleLabel}"
					onclick={() => i18n.toggle()}
				>
					<Translate size={15} />
					<span>{nextLocaleLabel}</span>
				</button>
			{/if}
		</header>

		<div class="offline-body">
			<div class="offline-head">
				<span class="offline-icon" aria-hidden="true">
					<WifiSlash size={30} weight="light" />
				</span>

				<h1>{i18n.t.offline.title}</h1>

				{#if network.simulatedOffline}
					<span class="offline-sim-note">{i18n.t.offline.simulatedBadge}</span>
				{/if}
			</div>

			{#if currentPoem}
				<div class="zen-wrap">
					{#key poemIndex}
						<figure class="zen-poem">
							<blockquote class="zen-poem__text">{currentPoem.text}</blockquote>
							<figcaption class="zen-poem__author">{currentPoem.author}</figcaption>
						</figure>
					{/key}

					<div class="poem-dots" role="tablist" aria-label="Zen poems">
						{#each poems as _, idx (idx)}
							<button
								type="button"
								role="tab"
								aria-selected={idx === poemIndex}
								aria-label="Poem {idx + 1}"
								class={['poem-dot', idx === poemIndex && 'poem-dot--active']}
								onclick={() => (poemIndex = idx)}
							></button>
						{/each}
					</div>
				</div>
			{/if}

			<div class="offline-actions">
				<Button
					variant="primary"
					size="md"
					loading={network.checking}
					onclick={() => network.retry()}
				>
					<ArrowsClockwise size={17} weight="bold" />
					<span>{i18n.t.offline.retry}</span>
				</Button>

				{#if network.simulatedOffline}
					<Button variant="ghost" size="md" onclick={() => network.endSimulation()}>
						<WifiHigh size={17} weight="bold" />
						<span>{i18n.t.offline.endSimulation}</span>
					</Button>
				{/if}
			</div>
		</div>
	</div>
{/if}

{#if dev}
	<button
		type="button"
		class={['sim-toggle', network.simulatedOffline && 'sim-toggle--active']}
		aria-pressed={network.simulatedOffline}
		onclick={() => network.toggleSimulation()}
		title="Dev only: simulate offline state"
	>
		{#if network.simulatedOffline}
			<WifiHigh size={15} weight="bold" />
			<span>Back Online</span>
		{:else}
			<WifiSlash size={15} weight="bold" />
			<span>Simulate Offline</span>
		{/if}
	</button>
{/if}

<style>
	.offline-screen {
		position: fixed;
		inset: 0;
		z-index: 55;
		display: flex;
		flex-direction: column;
		min-height: 100dvh;
		background-color: var(--bg-base);
		overflow-y: auto;
	}

	.offline-topbar {
		width: 100%;
		max-width: var(--container-max);
		margin: 0 auto;
		padding: 1.25rem 1.25rem 0;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	@media (min-width: 768px) {
		.offline-topbar {
			padding: 1.5rem 2rem 0;
		}
	}

	.offline-topbar__brand {
		opacity: 0.72;
	}

	.offline-lang {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 36px;
		padding: 0 0.75rem;
		border-radius: var(--radius-pill);
		color: var(--text-muted);
		font-size: var(--text-xs);
		font-weight: 500;
		transition: color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
		}
	}

	.offline-body {
		flex: 1;
		width: 100%;
		max-width: 560px;
		margin: 0 auto;
		padding: 3rem 1.75rem 5rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
		gap: 2.5rem;
	}

	.offline-head {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.85rem;
	}

	.offline-icon {
		color: var(--text-muted);
		opacity: 0.75;
		display: inline-flex;
	}

	.offline-head h1 {
		font-size: clamp(1.3rem, 4.4vw, 1.85rem);
		font-weight: 600;
		letter-spacing: -0.015em;
		color: var(--text-primary);
	}

	.offline-sim-note {
		font-size: 11px;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--color-warning);
		opacity: 0.85;
	}

	:global(:lang(my)) .offline-sim-note {
		letter-spacing: 0;
		text-transform: none;
	}

	.zen-wrap {
		width: 100%;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.75rem;
		padding: 0.5rem 0;
	}

	.zen-poem {
		max-width: 44ch;
		animation: poem-fade 0.8s var(--ease-out);
	}

	.zen-poem__text {
		font-size: 0.8125rem;
		line-height: 2;
		color: var(--text-secondary);
		opacity: 0.86;
		font-style: italic;
		white-space: pre-line;
	}

	:global(:lang(my)) .zen-poem__text {
		font-style: normal;
		line-height: 2.2;
	}

	.zen-poem__author {
		margin-top: 1.1rem;
		font-size: 0.72rem;
		color: var(--text-muted);
		letter-spacing: 0.04em;
	}

	@keyframes poem-fade {
		from {
			opacity: 0;
			transform: translateY(6px);
		}
		to {
			opacity: 1;
			transform: translateY(0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.zen-poem {
			animation: none;
		}
	}

	.poem-dots {
		display: inline-flex;
		align-items: center;
		gap: 0.65rem;
	}

	.poem-dot {
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background-color: var(--border-strong);
		padding: 0;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--text-secondary);
		}
	}

	.poem-dot--active {
		background-color: var(--color-primary);
		transform: scale(1.25);
	}

	.offline-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.75rem;
		margin-top: 0.5rem;
	}

	.sim-toggle {
		position: fixed;
		left: 0.85rem;
		bottom: calc(74px + env(safe-area-inset-bottom));
		z-index: 58;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		height: 36px;
		padding: 0 0.85rem;
		border-radius: var(--radius-pill);
		background-color: rgba(38, 38, 38, 0.92);
		backdrop-filter: blur(10px);
		border: 1px solid var(--border-default);
		color: var(--text-secondary);
		font-size: var(--text-xs);
		font-weight: 600;
		box-shadow: var(--shadow-pill);
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out),
			background-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-strong);
			color: var(--text-primary);
		}
	}

	.sim-toggle--active {
		background-color: var(--color-primary);
		border-color: var(--color-primary);
		color: var(--color-primary-ink);

		&:hover {
			background-color: var(--color-primary-hover);
			border-color: var(--color-primary-hover);
			color: var(--color-primary-ink);
		}
	}

	@media (min-width: 768px) {
		.sim-toggle {
			bottom: 1rem;
			left: 1rem;
		}
	}
</style>
