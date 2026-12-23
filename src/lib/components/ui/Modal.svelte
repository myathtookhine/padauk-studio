<script lang="ts">
	import type { Snippet } from 'svelte';
	import X from 'phosphor-svelte/lib/X';

	interface Props {
		open: boolean;
		title: string;
		subtitle?: string;
		size?: 'sm' | 'md' | 'lg' | 'xl';
		onclose?: () => void;
		children: Snippet;
		footer?: Snippet;
	}

	let {
		open = $bindable(false),
		title,
		subtitle,
		size = 'md',
		onclose,
		children,
		footer
	}: Props = $props();

	let dialogEl = $state<HTMLDialogElement | null>(null);

	$effect(() => {
		const el = dialogEl;
		if (!el) return;
		if (open && !el.open) {
			el.showModal();
		} else if (!open && el.open) {
			el.close();
		}
	});

	function handleClose() {
		if (open) {
			open = false;
		}
		onclose?.();
	}

	function handleBackdropClick(e: MouseEvent) {
		if (e.target === dialogEl) {
			open = false;
		}
	}
</script>

<dialog
	class={['modal', `modal--${size}`]}
	bind:this={dialogEl}
	onclose={handleClose}
	onclick={handleBackdropClick}
	aria-labelledby="modal-title"
>
	{#if open}
		<div class="modal__panel">
			<header class="modal__header">
				<div class="modal__heading">
					<h2 id="modal-title">{title}</h2>
					{#if subtitle}
						<p>{subtitle}</p>
					{/if}
				</div>
				<button
					type="button"
					class="modal__close"
					aria-label="Close modal"
					onclick={() => (open = false)}
				>
					<X size={18} weight="bold" />
				</button>
			</header>

			<div class="modal__body">
				{@render children()}
			</div>

			{#if footer}
				<footer class="modal__footer">
					{@render footer()}
				</footer>
			{/if}
		</div>
	{/if}
</dialog>

<style>
	.modal {
		margin: auto;
		padding: 0;
		width: calc(100vw - 2rem);
		max-height: calc(100dvh - 2rem);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		color: var(--text-primary);
		box-shadow: var(--shadow-pill);
		overflow: hidden;
	}

	.modal--sm {
		max-width: 440px;
	}

	.modal--md {
		max-width: 560px;
	}

	.modal--lg {
		max-width: 720px;
	}

	.modal--xl {
		max-width: 840px;
	}

	.modal::backdrop {
		background-color: rgba(10, 10, 10, 0.72);
		backdrop-filter: blur(6px);
	}

	.modal__panel {
		display: flex;
		flex-direction: column;
		max-height: calc(100dvh - 2rem);
	}

	.modal__header {
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		gap: 1rem;
		padding: 1.25rem 1.35rem 1rem;
		border-bottom: 1px solid var(--border-subtle);
	}

	.modal__heading h2 {
		font-size: var(--text-lg);
		font-weight: 700;
	}

	.modal__heading p {
		font-size: var(--text-xs);
		color: var(--text-muted);
		margin-top: 0.2rem;
	}

	.modal__close {
		width: 44px;
		height: 44px;
		margin: -0.4rem -0.5rem -0.4rem 0;
		border-radius: var(--radius-pill);
		color: var(--text-muted);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
			color: var(--text-primary);
		}
	}

	.modal__body {
		padding: 1.25rem 1.35rem;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.modal__footer {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 1rem 1.35rem 1.2rem;
		border-top: 1px solid var(--border-subtle);
	}
</style>
