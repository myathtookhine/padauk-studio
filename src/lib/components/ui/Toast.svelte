<script lang="ts">
	import { fly } from 'svelte/transition';
	import X from 'phosphor-svelte/lib/X';
	import { toast } from '$lib/stores/toast.svelte';
</script>

{#if toast.items.length > 0}
	<div class="toast-stack" role="status" aria-live="polite">
		{#each toast.items as item (item.id)}
			<div
				class="toast toast--{item.kind}"
				in:fly={{ y: 16, duration: 200 }}
				out:fly={{ y: 12, duration: 160 }}
			>
				<span class="toast__dot" aria-hidden="true"></span>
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
		z-index: 60;
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
		max-width: min(360px, calc(100vw - 2rem));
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
		padding: 0.75rem 1rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-elevated);
		border: 1px solid var(--border-default);
		box-shadow: var(--shadow-toast);
		font-size: var(--text-sm);
		color: var(--text-primary);
	}

	.toast__dot {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		flex-shrink: 0;
		background-color: var(--color-primary);
	}

	.toast--success .toast__dot {
		background-color: var(--color-success);
	}

	.toast--error .toast__dot {
		background-color: var(--color-danger);
	}

	.toast__text {
		flex: 1;
	}

	.toast__close {
		display: inline-flex;
		color: var(--text-muted);
		padding: 0.2rem;

		&:hover {
			color: var(--text-primary);
		}
	}
</style>
