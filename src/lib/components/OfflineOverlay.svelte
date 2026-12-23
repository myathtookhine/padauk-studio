<script lang="ts">
	import { dev } from '$app/environment';
	import WifiSlash from 'phosphor-svelte/lib/WifiSlash';
	import WifiHigh from 'phosphor-svelte/lib/WifiHigh';
	import ArrowsClockwise from 'phosphor-svelte/lib/ArrowsClockwise';
	import BrandLogo from '$components/BrandLogo.svelte';
	import Button from '$components/ui/Button.svelte';
	import Badge from '$components/ui/Badge.svelte';
	import { network } from '$lib/stores/network.svelte';
	import { i18n } from '$lib/i18n/index.svelte';

	$effect(() => {
		network.init();
	});
</script>

{#if network.isOffline}
	<div class="offline-screen" role="alert" aria-live="assertive">
		<div class="offline-card">
			<div class="offline-card__brand">
				<BrandLogo variant="white" size="sm" />
			</div>

			<div class="offline-card__icon" aria-hidden="true">
				<WifiSlash size={32} weight="duotone" />
			</div>

			{#if network.simulatedOffline}
				<Badge tone="warning">{i18n.t.offline.simulatedBadge}</Badge>
			{/if}

			<h1>{i18n.t.offline.title}</h1>
			<p>{i18n.t.offline.subtitle}</p>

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
	}

	.offline-card {
		width: 100%;
		max-width: 440px;
		padding: 2rem 1.65rem;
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

	.offline-card__brand {
		opacity: 0.85;
		margin-bottom: 0.25rem;
	}

	.offline-card__icon {
		width: 68px;
		height: 68px;
		border-radius: var(--radius-pill);
		background-color: var(--color-warning-soft);
		border: 1px solid rgba(245, 166, 35, 0.3);
		color: var(--color-warning);
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.offline-card h1 {
		font-size: var(--text-xl);
		font-weight: 700;
		color: var(--text-primary);
	}

	.offline-card p {
		font-size: var(--text-sm);
		color: var(--text-secondary);
		line-height: 1.65;
		max-width: 36ch;
	}

	.offline-card__actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: center;
		gap: 0.65rem;
		margin-top: 0.5rem;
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
