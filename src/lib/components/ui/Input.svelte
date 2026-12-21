<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLInputAttributes } from 'svelte/elements';

	interface Props {
		id?: string;
		label?: string;
		hint?: string;
		error?: string;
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
	}

	let {
		id,
		label,
		hint,
		error,
		value = $bindable(''),
		type = 'text',
		placeholder = '',
		maxlength,
		required = false,
		disabled = false,
		readonly = false,
		grouped = false,
		leading,
		trailing
	}: Props = $props();

	const inputId = $derived(id ?? (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined));
</script>

<div class={['field', grouped && 'field--grouped']}>
	{#if label || hint}
		<div class="field__header">
			{#if label}
				<label class="field__label" for={inputId}>{label}</label>
			{/if}
			{#if hint}
				<span class="field__hint">{hint}</span>
			{/if}
		</div>
	{/if}

	<div class={['field__control', Boolean(error) && 'field__control--error']}>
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
			bind:value
			class="field__input"
		/>

		{#if trailing}
			<span class="field__addon field__addon--trailing">{@render trailing()}</span>
		{/if}
	</div>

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
		gap: 0.75rem;
		padding: 0 0.15rem;
	}

	.field__label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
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
			border-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-strong);
		}

		&:focus-within {
			background-color: var(--bg-input);
			border-color: var(--color-primary);
		}
	}

	.field__control--error {
		border-color: var(--color-danger);
	}

	.field--grouped .field__control {
		border-radius: 0;
		border: none;
		background-color: transparent;

		&:focus-within {
			border-color: transparent;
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

	.field__addon {
		display: inline-flex;
		align-items: center;
		color: var(--text-muted);
		flex-shrink: 0;
	}

	.field__error {
		font-size: var(--text-xs);
		color: var(--color-danger);
		padding-left: 0.15rem;
	}
</style>
