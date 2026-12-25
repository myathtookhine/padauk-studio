<script lang="ts">
	import { browser } from '$app/environment';
	import Warning from 'phosphor-svelte/lib/Warning';
	import WarningCircle from 'phosphor-svelte/lib/WarningCircle';
	import Info from 'phosphor-svelte/lib/Info';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import { confirmDialog } from '$lib/stores/confirm.svelte';

	let dialogEl = $state<HTMLDialogElement | null>(null);
	let typedText = $state('');
	let displayData = $state<typeof confirmDialog.current>(null);
	let closing = $state(false);
	let closeTimer: ReturnType<typeof setTimeout> | null = null;

	const requiredText = $derived(displayData?.requireText?.trim() ?? '');
	const textMatches = $derived(!requiredText || typedText.trim() === requiredText);
	const inputState = $derived.by(() => {
		if (!requiredText || !typedText) return 'default';
		return textMatches ? 'success' : 'danger';
	});
	const inputMessage = $derived.by(() => {
		if (!requiredText || !typedText) return '';
		return textMatches ? 'Name matched' : 'Entered name does not match';
	});

	$effect(() => {
		const current = confirmDialog.current;
		typedText = '';
		const el = dialogEl;
		if (!el) return;
		if (current) {
			if (closeTimer) {
				clearTimeout(closeTimer);
				closeTimer = null;
			}
			closing = false;
			displayData = current;
			if (!el.open) {
				el.showModal();
			}
		} else if (el.open && !closing) {
			const reduced =
				browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
			if (reduced) {
				el.close();
				displayData = null;
			} else {
				closing = true;
				closeTimer = setTimeout(() => {
					closing = false;
					if (el.open) el.close();
					displayData = null;
					closeTimer = null;
				}, 280);
			}
		}
	});

	$effect(() => {
		return () => {
			if (closeTimer) clearTimeout(closeTimer);
		};
	});

	function handleCancel(e: Event) {
		e.preventDefault();
		confirmDialog.cancel();
	}

	function handleBackdropClick(e: MouseEvent) {
		if (e.target === dialogEl) {
			confirmDialog.cancel();
		}
	}

	function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		if (!textMatches) return;
		confirmDialog.accept();
	}
</script>

<dialog
	class={['confirm-dialog', closing && 'confirm-dialog--closing']}
	bind:this={dialogEl}
	oncancel={handleCancel}
	onclick={handleBackdropClick}
	aria-labelledby="confirm-title"
	aria-describedby="confirm-message"
>
	{#if displayData}
		<form class="confirm__panel" novalidate onsubmit={handleSubmit}>
			<div class={['confirm__icon', `confirm__icon--${displayData.tone}`]} aria-hidden="true">
				{#if displayData.tone === 'danger'}
					<WarningCircle size={24} weight="fill" />
				{:else if displayData.tone === 'warning'}
					<Warning size={24} weight="fill" />
				{:else}
					<Info size={24} weight="fill" />
				{/if}
			</div>

			<div class="confirm__content">
				<h2 id="confirm-title">{displayData.title}</h2>
				<p id="confirm-message">{displayData.message}</p>
			</div>

			{#if requiredText}
				<div class="confirm__verify">
					<p class="confirm__prompt">
						Type <code class="confirm__token">{requiredText}</code> to confirm deletion:
					</p>
					<Input
						id="confirm-delete-input"
						bind:value={typedText}
						placeholder={requiredText}
						state={inputState}
						message={inputMessage}
					/>
				</div>
			{/if}

			<div class="confirm__actions">
				<Button variant="secondary" size="sm" onclick={() => confirmDialog.cancel()}>
					{displayData.cancelText}
				</Button>
				<Button
					type="submit"
					variant={displayData.tone === 'danger' ? 'danger' : 'primary'}
					size="sm"
					disabled={!textMatches}
				>
					{displayData.confirmText}
				</Button>
			</div>
		</form>
	{/if}
</dialog>

<style>
	.confirm-dialog {
		margin: auto;
		padding: 0;
		width: calc(100vw - 2rem);
		max-width: 440px;
		border: 1px solid var(--border-default);
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		color: var(--text-primary);
		box-shadow: var(--shadow-pill);
		overflow: hidden;
	}

	.confirm-dialog[open] {
		animation: confirmZoomIn 360ms cubic-bezier(0.16, 1, 0.3, 1) both;
	}

	.confirm-dialog.confirm-dialog--closing {
		animation: confirmZoomOut 280ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
	}

	@keyframes confirmZoomIn {
		from {
			opacity: 0;
			transform: scale(0.88);
		}
		to {
			opacity: 1;
			transform: scale(1);
		}
	}

	@keyframes confirmZoomOut {
		from {
			opacity: 1;
			transform: scale(1);
		}
		to {
			opacity: 0;
			transform: scale(0.88);
		}
	}

	.confirm-dialog::backdrop {
		background-color: rgba(10, 10, 10, 0.75);
		backdrop-filter: blur(6px);
	}

	.confirm-dialog[open]::backdrop {
		animation: confirmBackdropIn 320ms ease-out both;
	}

	.confirm-dialog.confirm-dialog--closing::backdrop {
		animation: confirmBackdropOut 280ms ease-in forwards;
	}

	@keyframes confirmBackdropIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	@keyframes confirmBackdropOut {
		from {
			opacity: 1;
		}
		to {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.confirm-dialog[open],
		.confirm-dialog.confirm-dialog--closing,
		.confirm-dialog[open]::backdrop,
		.confirm-dialog.confirm-dialog--closing::backdrop {
			animation: none;
		}
	}

	.confirm__panel {
		padding: 1.4rem;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.confirm__icon {
		width: 44px;
		height: 44px;
		border-radius: var(--radius-md);
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.confirm__icon--default {
		background-color: var(--color-info-soft);
		color: var(--color-info);
	}

	.confirm__icon--warning {
		background-color: var(--color-warning-soft);
		color: var(--color-warning);
	}

	.confirm__icon--danger {
		background-color: var(--color-danger-soft);
		color: var(--color-danger);
	}

	.confirm__content h2 {
		font-size: var(--text-lg);
		font-weight: 700;
		margin-bottom: 0.35rem;
	}

	.confirm__content p {
		font-size: var(--text-sm);
		color: var(--text-secondary);
		line-height: 1.55;
	}

	.confirm__verify {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
	}

	.confirm__prompt {
		font-size: var(--text-xs);
		color: var(--text-muted);
		line-height: 1.5;
	}

	.confirm__token {
		font-family: ui-monospace, monospace;
		font-size: var(--text-xs);
		color: var(--text-primary);
		padding: 0.12rem 0.42rem;
		border-radius: var(--radius-xs);
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		user-select: all;
	}

	.confirm__actions {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.65rem;
		margin-top: 0.25rem;
	}
</style>
