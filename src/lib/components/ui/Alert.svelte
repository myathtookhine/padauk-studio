<script lang="ts">
	import type { Snippet } from 'svelte';
	import Info from 'phosphor-svelte/lib/Info';
	import CheckCircle from 'phosphor-svelte/lib/CheckCircle';
	import Warning from 'phosphor-svelte/lib/Warning';
	import WarningCircle from 'phosphor-svelte/lib/WarningCircle';
	import X from 'phosphor-svelte/lib/X';

	export type AlertTone = 'info' | 'success' | 'warning' | 'danger';

	interface Props {
		tone?: AlertTone;
		title?: string;
		dismissible?: boolean;
		ondismiss?: () => void;
		children: Snippet;
		action?: Snippet;
	}

	let {
		tone = 'info',
		title,
		dismissible = false,
		ondismiss,
		children,
		action
	}: Props = $props();

	let dismissed = $state(false);

	function dismiss() {
		dismissed = true;
		ondismiss?.();
	}
</script>

{#if !dismissed}
	<div
		class={['alert', `alert--${tone}`]}
		role={tone === 'danger' || tone === 'warning' ? 'alert' : 'status'}
	>
		<span class="alert__icon" aria-hidden="true">
			{#if tone === 'success'}
				<CheckCircle size={20} weight="fill" />
			{:else if tone === 'warning'}
				<Warning size={20} weight="fill" />
			{:else if tone === 'danger'}
				<WarningCircle size={20} weight="fill" />
			{:else}
				<Info size={20} weight="fill" />
			{/if}
		</span>

		<div class="alert__body">
			{#if title}
				<strong class="alert__title">{title}</strong>
			{/if}
			<div class="alert__text">{@render children()}</div>
			{#if action}
				<div class="alert__action">{@render action()}</div>
			{/if}
		</div>

		{#if dismissible}
			<button type="button" class="alert__close" aria-label="Dismiss alert" onclick={dismiss}>
				<X size={16} weight="bold" />
			</button>
		{/if}
	</div>
{/if}

<style>
	.alert {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.95rem 1.1rem;
		border-radius: var(--radius-md);
		border: 1px solid var(--border-default);
		background-color: var(--bg-surface);
		font-size: var(--text-sm);
		line-height: 1.5;
	}

	.alert--info {
		background-color: var(--color-info-soft);
		border-color: rgba(100, 181, 246, 0.3);
	}

	.alert--info .alert__icon {
		color: var(--color-info);
	}

	.alert--success {
		background-color: var(--color-success-soft);
		border-color: rgba(111, 207, 115, 0.3);
	}

	.alert--success .alert__icon {
		color: var(--color-success);
	}

	.alert--warning {
		background-color: var(--color-warning-soft);
		border-color: rgba(245, 166, 35, 0.34);
	}

	.alert--warning .alert__icon {
		color: var(--color-warning);
	}

	.alert--danger {
		background-color: var(--color-danger-soft);
		border-color: rgba(255, 107, 104, 0.34);
	}

	.alert--danger .alert__icon {
		color: var(--color-danger);
	}

	.alert__icon {
		display: inline-flex;
		margin-top: 2px;
		flex-shrink: 0;
	}

	.alert__body {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.alert__title {
		color: var(--text-primary);
		font-weight: 600;
	}

	.alert__text {
		color: var(--text-secondary);
	}

	.alert__action {
		margin-top: 0.45rem;
	}

	.alert__close {
		width: 32px;
		height: 32px;
		margin: -0.25rem -0.35rem 0 0;
		border-radius: var(--radius-pill);
		color: var(--text-muted);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;

		&:hover {
			color: var(--text-primary);
			background-color: rgba(255, 255, 255, 0.06);
		}
	}
</style>
