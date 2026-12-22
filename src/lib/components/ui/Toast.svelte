<script lang="ts">
	import { fly } from 'svelte/transition';
	import CheckCircle from 'phosphor-svelte/lib/CheckCircle';
	import Warning from 'phosphor-svelte/lib/Warning';
	import WarningCircle from 'phosphor-svelte/lib/WarningCircle';
	import Info from 'phosphor-svelte/lib/Info';
	import X from 'phosphor-svelte/lib/X';
	import { toast } from '$lib/stores/toast.svelte';
</script>

{#if toast.items.length > 0}
	<div class="toast-stack" aria-live="polite">
		{#each toast.items as item (item.id)}
			<div
				class={['toast', `toast--${item.kind}`]}
				role={item.kind === 'error' || item.kind === 'warning' ? 'alert' : 'status'}
				in:fly={{ y: 16, duration: 200 }}
				out:fly={{ y: 12, duration: 160 }}
			>
				<span class="toast__icon" aria-hidden="true">
					{#if item.kind === 'success'}
						<CheckCircle size={18} weight="fill" />
					{:else if item.kind === 'warning'}
						<Warning size={18} weight="fill" />
					{:else if item.kind === 'error'}
						<WarningCircle size={18} weight="fill" />
					{:else}
						<Info size={18} weight="fill" />
					{/if}
				</span>
				<span class="toast__text">{item.text}</span>
				<button
					type="button"
					class="toast__close"
					aria-label="Dismiss notification"
					onclick={() => toast.dismiss(item.id)}
				>
					<X size={14} weight="bold" />
				</button>
			</div>
		{/each}
	</div>
{/if}

<style>
	.toast-stack {
		position: fixed;
		right: 1rem;
		bottom: calc(64px + env(safe-area-inset-bottom) + 1rem);
		z-index: 70;
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		max-width: min(380px, calc(100vw - 2rem));
	}

	@media (min-width: 768px) {
		.toast-stack {
			bottom: 1.5rem;
		}
	}

	.toast {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		padding: 0.8rem 1rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-elevated);
		border: 1px solid var(--border-default);
		box-shadow: var(--shadow-toast);
		font-size: var(--text-sm);
		color: var(--text-primary);
	}

	.toast--info {
		border-color: rgba(100, 181, 246, 0.35);
	}

	.toast--info .toast__icon {
		color: var(--color-info);
	}

	.toast--success {
		border-color: rgba(111, 207, 115, 0.35);
	}

	.toast--success .toast__icon {
		color: var(--color-success);
	}

	.toast--warning {
		border-color: rgba(245, 166, 35, 0.4);
	}

	.toast--warning .toast__icon {
		color: var(--color-warning);
	}

	.toast--error {
		border-color: rgba(255, 107, 104, 0.4);
	}

	.toast--error .toast__icon {
		color: var(--color-danger);
	}

	.toast__icon {
		display: inline-flex;
		flex-shrink: 0;
	}

	.toast__text {
		flex: 1;
		line-height: 1.4;
	}

	.toast__close {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border-radius: var(--radius-pill);
		color: var(--text-muted);
		flex-shrink: 0;

		&:hover {
			color: var(--text-primary);
			background-color: rgba(255, 255, 255, 0.08);
		}
	}
</style>
