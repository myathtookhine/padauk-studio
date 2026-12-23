<script lang="ts">
	import { dev } from '$app/environment';
	import WifiSlash from 'phosphor-svelte/lib/WifiSlash';
	import WifiHigh from 'phosphor-svelte/lib/WifiHigh';
	import ArrowsClockwise from 'phosphor-svelte/lib/ArrowsClockwise';
	import Translate from 'phosphor-svelte/lib/Translate';
	import BrandLogo from '$components/BrandLogo.svelte';
	import Button from '$components/ui/Button.svelte';
	import Badge from '$components/ui/Badge.svelte';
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
		<div class="offline-card">
			{#if studioConfig.features.bilingual}
				<button
					type="button"
					class="offline-lang"
					aria-label="Switch language to {nextLocaleLabel}"
					onclick={() => i18n.toggle()}
				>
					<Translate size={14} />
					<span>{nextLocaleLabel}</span>
				</button>
			{/if}

			<div class="offline-card__brand">
				<BrandLogo variant="white" size="sm" />
			</div>

			<div class="offline-card__icon" aria-hidden="true">
				<WifiSlash size={30} weight="duotone" />
			</div>

			{#if network.simulatedOffline}
				<Badge tone="warning">{i18n.t.offline.simulatedBadge}</Badge>
			{/if}

			<h1>{i18n.t.offline.title}</h1>

			{#if currentPoem}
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
			{/if}

			<div class="offline-card__actions">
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
					<Button variant="secondary" size="md" onclick={() => network.endSimulation()}>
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
		align-items: center;
		justify-content: center;
		padding: 1.5rem 1rem;
		background-color: rgba(24, 24, 24, 0.94);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		overflow-y: auto;
	}

	.offline-card {
		position: relative;
		width: 100%;
		max-width: 480px;
		padding: 2rem 1.5rem 1.75rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		box-shadow: var(--shadow-pill);
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.9rem;
	}

	.offline-lang {
		position: absolute;
		top: 0.9rem;
		right: 0.9rem;
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		height: 30px;
		padding: 0 0.65rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		color: var(--text-muted);
		font-size: 11px;
		font-weight: 500;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-strong);
			color: var(--text-primary);
		}
	}

	.offline-card__brand {
		opacity: 0.85;
		margin-bottom: 0.15rem;
	}

	.offline-card__icon {
		width: 64px;
		height: 64px;
		border-radius: var(--radius-pill);
		background-color: var(--color-warning-soft);
		border: 1px solid rgba(245, 166, 35, 0.3);
		color: var(--color-warning);
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.offline-card h1 {
		font-size: clamp(1.2rem, 4.5vw, var(--text-xl));
		font-weight: 700;
		color: var(--text-primary);
	}

	.zen-poem {
		width: 100%;
		padding: 1.1rem 1.15rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		animation: poem-fade 0.55s var(--ease-out);
	}

	.zen-poem__text {
		font-size: 0.78rem;
		line-height: 1.85;
		color: var(--text-secondary);
		font-style: italic;
		white-space: pre-line;
	}

	:global(:lang(my)) .zen-poem__text {
		font-style: normal;
		line-height: 2;
	}

	.zen-poem__author {
		margin-top: 0.65rem;
		font-size: 0.7rem;
		color: var(--text-muted);
		letter-spacing: 0.02em;
	}

	@keyframes poem-fade {
		from {
			opacity: 0;
			transform: translateY(4px);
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
		gap: 0.45rem;
	}

	.poem-dot {
		width: 7px;
		height: 7px;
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
		transform: scale(1.2);
	}

	.offline-card__actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.65rem;
		margin-top: 0.35rem;
		width: 100%;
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
