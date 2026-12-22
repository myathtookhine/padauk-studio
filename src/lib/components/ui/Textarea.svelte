<script lang="ts">
	export type FieldState = 'default' | 'success' | 'warning' | 'danger';

	interface Props {
		id?: string;
		label?: string;
		value?: string;
		placeholder?: string;
		rows?: number;
		maxlength?: number;
		showCount?: boolean;
		error?: string;
		state?: FieldState;
		message?: string;
		disabled?: boolean;
		oninput?: (e: Event) => void;
	}

	let {
		id,
		label,
		value = $bindable(''),
		placeholder = '',
		rows = 3,
		maxlength,
		showCount = false,
		error,
		state = 'default',
		message,
		disabled = false,
		oninput
	}: Props = $props();

	const inputId = $derived(id ?? (label ? `textarea-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined));
	const resolvedState = $derived<FieldState>(error ? 'danger' : state);
	const feedbackText = $derived(error || message || '');
	const nearLimit = $derived(Boolean(maxlength && value.length >= maxlength * 0.9));
</script>

<div class="field">
	{#if label || (showCount && maxlength)}
		<div class="field__header">
			{#if label}
				<label class="field__label" for={inputId}>{label}</label>
			{/if}
			{#if showCount && maxlength}
				<span class={['field__count', nearLimit && 'field__count--warn']}>
					{value.length}/{maxlength}
				</span>
			{/if}
		</div>
	{/if}

	<textarea
		id={inputId}
		{placeholder}
		{rows}
		{maxlength}
		{disabled}
		aria-invalid={resolvedState === 'danger' ? 'true' : undefined}
		bind:value
		{oninput}
		class={['field__textarea', resolvedState !== 'default' && `field__textarea--${resolvedState}`]}
	></textarea>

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
		padding: 0 0.15rem;
	}

	.field__label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
	}

	.field__count {
		font-size: var(--text-xs);
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}

	.field__count--warn {
		color: var(--color-warning);
	}

	.field__textarea {
		width: 100%;
		padding: 0.9rem 1rem;
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-md);
		font-size: var(--text-base);
		color: var(--text-primary);
		resize: vertical;
		min-height: 96px;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			box-shadow var(--duration-fast) var(--ease-out);

		&::placeholder {
			color: var(--text-muted);
		}

		&:hover {
			border-color: var(--border-strong);
		}

		&:focus {
			outline: none;
			background-color: var(--bg-input);
			border-color: var(--color-primary);
			box-shadow: none;
		}
	}

	.field__textarea--success {
		border-color: var(--color-success);

		&:hover,
		&:focus {
			border-color: var(--color-success);
			box-shadow: 0 0 0 3px var(--color-success-soft);
		}
	}

	.field__textarea--warning {
		border-color: var(--color-warning);

		&:hover,
		&:focus {
			border-color: var(--color-warning);
			box-shadow: 0 0 0 3px var(--color-warning-soft);
		}
	}

	.field__textarea--danger {
		border-color: var(--color-danger);

		&:hover,
		&:focus {
			border-color: var(--color-danger);
			box-shadow: 0 0 0 3px var(--color-danger-soft);
		}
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
