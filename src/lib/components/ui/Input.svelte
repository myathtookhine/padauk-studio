<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';
	import CheckCircle from 'phosphor-svelte/lib/CheckCircle';
	import Warning from 'phosphor-svelte/lib/Warning';
	import WarningCircle from 'phosphor-svelte/lib/WarningCircle';

	export type FieldState = 'default' | 'success' | 'warning' | 'danger';

	interface Props {
		id?: string;
		label?: string;
		hint?: string;
		error?: string;
		state?: FieldState;
		message?: string;
		value?: string;
		type?: HTMLInputAttributes['type'];
		placeholder?: string;
		maxlength?: number;
		required?: boolean;
		disabled?: boolean;
		readonly?: boolean;
		grouped?: boolean;
		leading?: Snippet;
		trailing?: Snippet;
		oninput?: (e: Event) => void;
		onblur?: (e: FocusEvent) => void;
	}

	let {
		id,
		label,
		hint,
		error,
		state = 'default',
		message,
		value = $bindable(''),
		type = 'text',
		placeholder = '',
		maxlength,
		required = false,
		disabled = false,
		readonly = false,
		grouped = false,
		leading,
		trailing,
		oninput,
		onblur
	}: Props = $props();

	const inputId = $derived(id ?? (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined));
	const resolvedState = $derived<FieldState>(error ? 'danger' : state);
	const feedbackText = $derived(error || message || '');
</script>

<div class={['field', grouped && 'field--grouped']}>
	{#if label || hint}
		<div class="field__header">
			{#if label}
				<label class="field__label" for={inputId}>
					{label}{#if required}<span class="field__req" aria-hidden="true"> *</span>{/if}
				</label>
			{/if}
			{#if hint}
				<span class="field__hint">{hint}</span>
			{/if}
		</div>
	{/if}

	<div class={['field__control', resolvedState !== 'default' && `field__control--${resolvedState}`]}>
		{#if leading}
			<span class="field__addon field__addon--leading">{@render leading()}</span>
		{/if}

		<input
			id={inputId}
			{type}
			{placeholder}
			{maxlength}
			{required}
			{disabled}
			{readonly}
			aria-invalid={resolvedState === 'danger' ? 'true' : undefined}
			bind:value
			{oninput}
			{onblur}
			class="field__input"
		/>

		{#if trailing}
			<span class="field__addon field__addon--trailing">{@render trailing()}</span>
		{:else if resolvedState === 'success'}
			<span class="field__status field__status--success" aria-hidden="true">
				<CheckCircle size={17} weight="fill" />
			</span>
		{:else if resolvedState === 'warning'}
			<span class="field__status field__status--warning" aria-hidden="true">
				<Warning size={17} weight="fill" />
			</span>
		{:else if resolvedState === 'danger'}
			<span class="field__status field__status--danger" aria-hidden="true">
				<WarningCircle size={17} weight="fill" />
			</span>
		{/if}
	</div>

	{#if feedbackText}
		<p
			class={['field__message', resolvedState !== 'default' && `field__message--${resolvedState}`]}
			role={resolvedState === 'danger' ? 'alert' : undefined}
		>
			{feedbackText}
		</p>
	{/if}
</div>

<style>
	.field {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		width: 100%;
	}

	.field__header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0 0.15rem;
	}

	.field__label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
	}

	.field__req {
		color: var(--color-primary);
	}

	.field__hint {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.field__control {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		min-height: 50px;
		padding: 0 1rem;
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-md);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			box-shadow var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-strong);
		}

		&:focus-within {
			background-color: var(--bg-input);
			border-color: var(--color-primary);
		}
	}

	.field__control--success {
		border-color: var(--color-success);

		&:hover,
		&:focus-within {
			border-color: var(--color-success);
			box-shadow: 0 0 0 3px var(--color-success-soft);
		}
	}

	.field__control--warning {
		border-color: var(--color-warning);

		&:hover,
		&:focus-within {
			border-color: var(--color-warning);
			box-shadow: 0 0 0 3px var(--color-warning-soft);
		}
	}

	.field__control--danger {
		border-color: var(--color-danger);

		&:hover,
		&:focus-within {
			border-color: var(--color-danger);
			box-shadow: 0 0 0 3px var(--color-danger-soft);
		}
	}

	.field--grouped .field__control {
		border-radius: 0;
		border: none;
		background-color: transparent;

		&:focus-within {
			border-color: transparent;
			box-shadow: none;
			background-color: rgba(255, 255, 255, 0.03);
		}
	}

	.field__input {
		width: 100%;
		min-width: 0;
		background: transparent;
		border: none;
		outline: none;
		font-size: var(--text-base);
		color: var(--text-primary);

		&::placeholder {
			color: var(--text-muted);
		}

		&:focus-visible {
			box-shadow: none;
		}
	}

	.field__addon,
	.field__status {
		display: inline-flex;
		align-items: center;
		flex-shrink: 0;
	}

	.field__addon {
		color: var(--text-muted);
	}

	.field__status--success {
		color: var(--color-success);
	}

	.field__status--warning {
		color: var(--color-warning);
	}

	.field__status--danger {
		color: var(--color-danger);
	}

	.field__message {
		font-size: var(--text-xs);
		color: var(--text-muted);
		padding-left: 0.15rem;
	}

	.field__message--success {
		color: var(--color-success);
	}

	.field__message--warning {
		color: var(--color-warning);
	}

	.field__message--danger {
		color: var(--color-danger);
	}
</style>
