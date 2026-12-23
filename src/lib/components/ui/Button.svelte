<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes, HTMLAnchorAttributes } from 'svelte/elements';

	interface Props {
		variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'icon';
		size?: 'sm' | 'md' | 'lg';
		iconOnly?: boolean;
		fullWidth?: boolean;
		href?: string;
		type?: HTMLButtonAttributes['type'];
		disabled?: boolean;
		loading?: boolean;
		ariaLabel?: string;
		onclick?: (e: MouseEvent) => void;
		target?: HTMLAnchorAttributes['target'];
		rel?: HTMLAnchorAttributes['rel'];
		children: Snippet;
	}

	let {
		variant = 'primary',
		size = 'md',
		iconOnly = false,
		fullWidth = false,
		href,
		type = 'button',
		disabled = false,
		loading = false,
		ariaLabel,
		onclick,
		target,
		rel,
		children
	}: Props = $props();
</script>

{#if href}
	<a
		{href}
		{target}
		rel={target === '_blank' ? (rel ?? 'noopener noreferrer') : rel}
		aria-label={ariaLabel}
		class={[
			'btn',
			`btn--${variant}`,
			`btn--${size}`,
			(iconOnly || variant === 'icon') && 'btn--square',
			fullWidth && 'btn--full'
		]}
		{onclick}
	>
		{@render children()}
	</a>
{:else}
	<button
		{type}
		disabled={disabled || loading}
		aria-label={ariaLabel}
		class={[
			'btn',
			`btn--${variant}`,
			`btn--${size}`,
			(iconOnly || variant === 'icon') && 'btn--square',
			fullWidth && 'btn--full'
		]}
		{onclick}
	>
		{#if loading}
			<span class="btn__spinner" aria-hidden="true"></span>
		{/if}
		{@render children()}
	</button>
{/if}

<style>
	.btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		border-radius: var(--radius-pill);
		font-family: var(--font-body);
		font-weight: 600;
		letter-spacing: -0.01em;
		white-space: nowrap;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) var(--ease-out),
			opacity var(--duration-fast) var(--ease-out);

		&:active:not(:disabled) {
			transform: scale(0.98);
		}

		&:disabled {
			opacity: 0.45;
			cursor: not-allowed;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.btn:active:not(:disabled) {
			transform: none;
		}
	}

	.btn--full {
		width: 100%;
	}

	/* Sizes */
	.btn--sm {
		height: 36px;
		padding: 0 1rem;
		font-size: var(--text-sm);
	}

	.btn--md {
		height: 44px;
		padding: 0 1.4rem;
		font-size: var(--text-base);
	}

	.btn--lg {
		height: 50px;
		padding: 0 1.75rem;
		font-size: var(--text-base);
	}

	/* Variants */
	.btn--primary {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);

		&:hover:not(:disabled) {
			background-color: var(--color-primary-hover);
		}
	}

	.btn--secondary {
		background-color: var(--bg-surface);
		color: var(--text-primary);
		border: 1px solid var(--border-default);

		&:hover:not(:disabled) {
			background-color: var(--bg-elevated);
			border-color: var(--border-strong);
		}
	}

	.btn--ghost {
		background-color: transparent;
		color: var(--text-secondary);

		&:hover:not(:disabled) {
			background-color: var(--bg-surface);
			color: var(--text-primary);
		}
	}

	.btn--danger {
		background-color: var(--color-danger-soft);
		color: var(--color-danger);
		border: 1px solid rgba(239, 83, 80, 0.25);

		&:hover:not(:disabled) {
			background-color: rgba(239, 83, 80, 0.22);
		}
	}

	.btn--icon {
		background-color: var(--bg-surface);
		color: var(--text-primary);
		border: 1px solid var(--border-subtle);

		&:hover:not(:disabled) {
			background-color: var(--bg-elevated);
			border-color: var(--border-default);
		}
	}

	.btn--square {
		padding: 0;
		width: 44px;
		height: 44px;
	}

	.btn--square.btn--sm {
		position: relative;
		width: 36px;
		height: 36px;
	}

	.btn--square.btn--sm::before {
		content: '';
		position: absolute;
		inset: -4px;
	}

	.btn--square.btn--lg {
		width: 50px;
		height: 50px;
	}

	.btn__spinner {
		width: 15px;
		height: 15px;
		border: 2px solid currentColor;
		border-right-color: transparent;
		border-radius: 50%;
		animation: spin 0.65s linear infinite;
	}

	@keyframes spin {
		to {
			transform: rotate(360deg);
		}
	}
</style>
