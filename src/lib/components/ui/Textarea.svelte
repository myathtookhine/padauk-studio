<script lang="ts">
	import ArrowsOutSimple from 'phosphor-svelte/lib/ArrowsOutSimple';
	import ArrowsInSimple from 'phosphor-svelte/lib/ArrowsInSimple';

	export type FieldState = 'default' | 'success' | 'warning' | 'danger';

	interface Props {
		id?: string;
		label?: string;
		value?: string;
		placeholder?: string;
		rows?: number;
		maxlength?: number;
		showCount?: boolean;
		expandable?: boolean;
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
		expandable = true,
		error,
		state: fieldState = 'default',
		message,
		disabled = false,
		oninput
	}: Props = $props();

	let textareaEl = $state<HTMLTextAreaElement | null>(null);
	let expanded = $state(false);

	const inputId = $derived(id ?? (label ? `textarea-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined));
	const resolvedState = $derived<FieldState>(error ? 'danger' : fieldState);
	const feedbackText = $derived(error || message || '');
	const nearLimit = $derived(Boolean(maxlength && value.length >= maxlength * 0.9));

	function syncHeight() {
		const el = textareaEl;
		if (!el) return;
		el.style.height = 'auto';
		const minPx = expanded ? 240 : Math.max(96, rows * 28);
		const maxPx = expanded ? 520 : 320;
		const next = Math.max(minPx, Math.min(maxPx, el.scrollHeight + 2));
		el.style.height = `${next}px`;
	}

	$effect(() => {
		void value;
		void expanded;
		syncHeight();
	});

	function handleInput(e: Event) {
		syncHeight();
		oninput?.(e);
	}
</script>

<div class="field">
	{#if label || (showCount && maxlength) || expandable}
		<div class="field__header">
			{#if label}
				<label class="field__label" for={inputId}>{label}</label>
			{:else}
				<span></span>
			{/if}
			<div class="field__tools">
				{#if showCount && maxlength}
					<span class={['field__count', nearLimit && 'field__count--warn']}>
						{value.length}/{maxlength}
					</span>
				{/if}
				{#if expandable}
					<button
						type="button"
						class="field__expand"
						aria-label={expanded ? 'Collapse text box' : 'Expand text box'}
						title={expanded ? 'Collapse' : 'Expand'}
						onclick={() => (expanded = !expanded)}
					>
						{#if expanded}
							<ArrowsInSimple size={14} weight="bold" />
						{:else}
							<ArrowsOutSimple size={14} weight="bold" />
						{/if}
					</button>
				{/if}
			</div>
		</div>
	{/if}

	<textarea
		bind:this={textareaEl}
		id={inputId}
		{placeholder}
		rows={expanded ? Math.max(8, rows) : rows}
		{maxlength}
		{disabled}
		aria-invalid={resolvedState === 'danger' ? 'true' : undefined}
		bind:value
		oninput={handleInput}
		class={[
			'field__textarea',
			expanded && 'field__textarea--expanded',
			resolvedState !== 'default' && `field__textarea--${resolvedState}`
		]}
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
		gap: 0.5rem;
		padding: 0 0.15rem;
	}

	.field__label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
	}

	.field__tools {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
	}

	.field__count {
		font-size: var(--text-xs);
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}

	.field__count--warn {
		color: var(--color-warning);
	}

	.field__expand {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 26px;
		height: 26px;
		border-radius: var(--radius-xs);
		color: var(--text-muted);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
			color: var(--text-primary);
		}
	}

	.field__textarea {
		width: 100%;
		padding: 0.9rem 1rem;
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-md);
		font-size: var(--text-base);
		line-height: 1.6;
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

	.field__textarea--expanded {
		min-height: 240px;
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
