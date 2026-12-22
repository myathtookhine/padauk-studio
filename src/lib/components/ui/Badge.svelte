<script lang="ts">
	import type { Snippet } from 'svelte';

	export type BadgeTone = 'neutral' | 'primary' | 'success' | 'warning' | 'danger' | 'draft';

	interface Props {
		tone?: BadgeTone;
		children: Snippet;
	}

	let { tone = 'neutral', children }: Props = $props();
</script>

<span class={['badge', `badge--${tone}`]}>
	{@render children()}
</span>

<style>
	.badge {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		font-size: 11px;
		font-weight: 500;
		line-height: 1.3;
		padding: 0.14rem 0.52rem;
		border-radius: var(--radius-pill);
		white-space: nowrap;
	}

	.badge--neutral {
		background-color: var(--bg-elevated);
		color: var(--text-secondary);
	}

	.badge--primary {
		background-color: var(--color-primary-soft);
		color: var(--color-primary);
	}

	.badge--success {
		background-color: var(--color-success-soft);
		color: var(--color-success);
	}

	.badge--warning {
		background-color: var(--color-warning-soft);
		color: var(--color-warning);
	}

	.badge--danger {
		background-color: var(--color-danger-soft);
		color: var(--color-danger);
	}

	.badge--draft {
		background-color: transparent;
		border: 1px dashed var(--text-muted);
		color: var(--text-secondary);
	}
</style>
