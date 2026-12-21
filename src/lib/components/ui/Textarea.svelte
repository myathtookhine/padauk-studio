<script lang="ts">
	interface Props {
		id?: string;
		label?: string;
		value?: string;
		placeholder?: string;
		rows?: number;
		maxlength?: number;
		showCount?: boolean;
		error?: string;
		disabled?: boolean;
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
		disabled = false
	}: Props = $props();

	const inputId = $derived(id ?? (label ? `textarea-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined));
</script>

<div class="field">
	{#if label || (showCount && maxlength)}
		<div class="field__header">
			{#if label}
				<label class="field__label" for={inputId}>{label}</label>
			{/if}
			{#if showCount && maxlength}
				<span class="field__count">{value.length}/{maxlength}</span>
			{/if}
		</div>
	{/if}

	<textarea
		id={inputId}
		{placeholder}
		{rows}
		{maxlength}
		{disabled}
		bind:value
		class={['field__textarea', Boolean(error) && 'field__textarea--error']}
	></textarea>

	{#if error}
		<p class="field__error">{error}</p>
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
			border-color var(--duration-fast) var(--ease-out);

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

	.field__textarea--error {
		border-color: var(--color-danger);
	}

	.field__error {
		font-size: var(--text-xs);
		color: var(--color-danger);
		padding-left: 0.15rem;
	}
</style>
