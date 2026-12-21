<script lang="ts">
	import CaretDown from 'phosphor-svelte/lib/CaretDown';

	interface Option {
		value: string;
		label: string;
	}

	interface Props {
		id?: string;
		label?: string;
		value?: string;
		options: Option[];
		placeholder?: string;
		disabled?: boolean;
		error?: string;
	}

	let {
		id,
		label,
		value = $bindable(''),
		options,
		placeholder,
		disabled = false,
		error
	}: Props = $props();

	const selectId = $derived(id ?? (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined));
</script>

<div class="field">
	{#if label}
		<label class="field__label" for={selectId}>{label}</label>
	{/if}

	<div class="field__wrap">
		<select
			id={selectId}
			bind:value
			{disabled}
			class={['field__select', Boolean(error) && 'field__select--error']}
		>
			{#if placeholder}
				<option value="" disabled>{placeholder}</option>
			{/if}
			{#each options as opt (opt.value)}
				<option value={opt.value}>{opt.label}</option>
			{/each}
		</select>
		<span class="field__chevron" aria-hidden="true">
			<CaretDown size={16} weight="bold" />
		</span>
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

	.field__label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
		padding-left: 0.15rem;
	}

	.field__wrap {
		position: relative;
		display: flex;
		align-items: center;
	}

	.field__select {
		width: 100%;
		min-height: 50px;
		padding: 0 2.5rem 0 1rem;
		appearance: none;
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-md);
		font-size: var(--text-base);
		color: var(--text-primary);
		cursor: pointer;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-strong);
		}

		&:focus {
			outline: none;
			border-color: var(--color-primary);
			box-shadow: none;
		}
	}

	.field__select--error {
		border-color: var(--color-danger);
	}

	.field__chevron {
		position: absolute;
		right: 0.95rem;
		color: var(--text-muted);
		pointer-events: none;
		display: inline-flex;
	}

	.field__error {
		font-size: var(--text-xs);
		color: var(--color-danger);
		padding-left: 0.15rem;
	}
</style>
