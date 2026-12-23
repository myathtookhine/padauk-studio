<script lang="ts">
	import CaretDown from 'phosphor-svelte/lib/CaretDown';
	import Check from 'phosphor-svelte/lib/Check';
	import X from 'phosphor-svelte/lib/X';
	import type { FieldState } from '$components/ui/Input.svelte';
	import type { SelectOption } from '$components/ui/Select.svelte';

	interface Props {
		id?: string;
		label?: string;
		value?: string[];
		options: SelectOption[];
		placeholder?: string;
		disabled?: boolean;
		error?: string;
		state?: FieldState;
		message?: string;
		onchange?: (value: string[]) => void;
	}

	let {
		id,
		label,
		value = $bindable<string[]>([]),
		options,
		placeholder = 'Select options',
		disabled = false,
		error,
		state: fieldState = 'default',
		message,
		onchange
	}: Props = $props();

	let open = $state(false);
	let highlightedIndex = $state(-1);
	let rootEl = $state<HTMLDivElement | null>(null);
	let triggerEl = $state<HTMLDivElement | null>(null);

	const selectId = $derived(
		id ?? (label ? `multiselect-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined)
	);
	const resolvedState = $derived<FieldState>(error ? 'danger' : fieldState);
	const feedbackText = $derived(error || message || '');
	const selectedSet = $derived(new Set(value));
	const selectedOptions = $derived(options.filter((opt) => selectedSet.has(opt.value)));

	function openMenu() {
		if (disabled) return;
		open = true;
		highlightedIndex = options.length > 0 ? 0 : -1;
	}

	function closeMenu(returnFocus = false) {
		open = false;
		if (returnFocus) triggerEl?.focus();
	}

	function toggleMenu() {
		if (disabled) return;
		if (open) closeMenu();
		else openMenu();
	}

	function toggleOption(optValue: string) {
		const next = selectedSet.has(optValue)
			? value.filter((v) => v !== optValue)
			: [...value, optValue];
		value = next;
		onchange?.(next);
	}

	function removeChip(optValue: string, e: MouseEvent) {
		e.stopPropagation();
		if (disabled) return;
		const next = value.filter((v) => v !== optValue);
		value = next;
		onchange?.(next);
	}

	function handleKeydown(e: KeyboardEvent) {
		if (disabled) return;
		if (!open) {
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				openMenu();
			}
			return;
		}

		if (e.key === 'Escape') {
			e.preventDefault();
			closeMenu(true);
		} else if (e.key === 'ArrowDown') {
			e.preventDefault();
			highlightedIndex = (highlightedIndex + 1) % Math.max(options.length, 1);
		} else if (e.key === 'ArrowUp') {
			e.preventDefault();
			highlightedIndex = (highlightedIndex - 1 + options.length) % Math.max(options.length, 1);
		} else if (e.key === 'Enter' || e.key === ' ') {
			e.preventDefault();
			if (options[highlightedIndex]) {
				toggleOption(options[highlightedIndex].value);
			}
		} else if (e.key === 'Tab') {
			closeMenu(false);
		}
	}

	$effect(() => {
		if (!open) return;
		const onDocClick = (e: MouseEvent) => {
			if (rootEl && !rootEl.contains(e.target as Node)) {
				closeMenu(false);
			}
		};
		document.addEventListener('mousedown', onDocClick);
		return () => document.removeEventListener('mousedown', onDocClick);
	});
</script>

<div class="field" bind:this={rootEl}>
	{#if label}
		<span id="{selectId}-label" class="field__label">{label}</span>
	{/if}

	<div class="dropdown">
		<div
			id={selectId}
			role="combobox"
			tabindex={disabled ? -1 : 0}
			aria-expanded={open}
			aria-haspopup="listbox"
			aria-labelledby={label ? `${selectId}-label` : undefined}
			aria-controls={selectId ? `${selectId}-listbox` : undefined}
			aria-disabled={disabled ? 'true' : undefined}
			aria-invalid={resolvedState === 'danger' ? 'true' : undefined}
			bind:this={triggerEl}
			class={[
				'dropdown__trigger',
				open && 'dropdown__trigger--open',
				disabled && 'dropdown__trigger--disabled',
				resolvedState !== 'default' && `dropdown__trigger--${resolvedState}`
			]}
			onclick={toggleMenu}
			onkeydown={handleKeydown}
		>
			<div class="dropdown__chips">
				{#if selectedOptions.length === 0}
					<span class="dropdown__placeholder">{placeholder}</span>
				{:else}
					{#each selectedOptions as opt (opt.value)}
						<span class="chip">
							<span>{opt.label}</span>
							<button
								type="button"
								class="chip__remove"
								aria-label="Remove {opt.label}"
								onclick={(e) => removeChip(opt.value, e)}
							>
								<X size={11} weight="bold" />
							</button>
						</span>
					{/each}
				{/if}
			</div>

			<span class={['dropdown__caret', open && 'dropdown__caret--open']} aria-hidden="true">
				<CaretDown size={16} weight="bold" />
			</span>
		</div>

		{#if open}
			<ul
				id={selectId ? `${selectId}-listbox` : undefined}
				class="dropdown__menu"
				role="listbox"
				aria-multiselectable="true"
				aria-label={label || placeholder}
			>
				{#if options.length === 0}
					<li class="dropdown__empty">No categories yet</li>
				{:else}
					{#each options as opt, i (opt.value)}
						<li
							role="option"
							aria-selected={selectedSet.has(opt.value)}
							class={[
								'dropdown__option',
								selectedSet.has(opt.value) && 'dropdown__option--selected',
								i === highlightedIndex && 'dropdown__option--highlighted'
							]}
							onmouseenter={() => (highlightedIndex = i)}
							onmousedown={(e) => {
								e.preventDefault();
								toggleOption(opt.value);
							}}
						>
							<span class={['option-box', selectedSet.has(opt.value) && 'option-box--checked']} aria-hidden="true">
								{#if selectedSet.has(opt.value)}
									<Check size={12} weight="bold" />
								{/if}
							</span>
							<span class="option-label">{opt.label}</span>
						</li>
					{/each}
				{/if}
			</ul>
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

	.field__label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
		padding-left: 0.15rem;
	}

	.dropdown {
		position: relative;
		width: 100%;
	}

	.dropdown__trigger {
		width: 100%;
		min-height: 50px;
		padding: 0.45rem 0.9rem;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.65rem;
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-md);
		color: var(--text-primary);
		cursor: pointer;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			box-shadow var(--duration-fast) var(--ease-out);

		&:hover:not(.dropdown__trigger--disabled) {
			border-color: var(--border-strong);
		}
	}

	.dropdown__trigger--open {
		border-color: var(--color-primary);
	}

	.dropdown__trigger--disabled {
		opacity: 0.45;
		cursor: not-allowed;
	}

	.dropdown__trigger--success {
		border-color: var(--color-success);
	}

	.dropdown__trigger--warning {
		border-color: var(--color-warning);
	}

	.dropdown__trigger--danger {
		border-color: var(--color-danger);
	}

	.dropdown__chips {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.35rem;
		flex: 1;
		min-width: 0;
	}

	.dropdown__placeholder {
		font-size: var(--text-base);
		color: var(--text-muted);
	}

	.chip {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
		padding: 0.2rem 0.35rem 0.2rem 0.6rem;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary-soft);
		border: 1px solid rgba(250, 179, 4, 0.3);
		color: var(--color-primary);
		font-size: var(--text-xs);
		font-weight: 600;
		line-height: 1.25;
	}

	.chip__remove {
		width: 18px;
		height: 18px;
		border-radius: 50%;
		color: var(--color-primary);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition: background-color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: rgba(250, 179, 4, 0.24);
		}
	}

	.dropdown__caret {
		display: inline-flex;
		color: var(--text-muted);
		flex-shrink: 0;
		transition: transform var(--duration-fast) var(--ease-out);
	}

	.dropdown__caret--open {
		transform: rotate(180deg);
		color: var(--color-primary);
	}

	.dropdown__menu {
		position: absolute;
		top: calc(100% + 6px);
		left: 0;
		right: 0;
		z-index: 45;
		list-style: none;
		padding: 0.35rem;
		max-height: 240px;
		overflow-y: auto;
		background-color: var(--bg-surface);
		border: 1px solid var(--border-strong);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-pill);
	}

	.dropdown__option {
		display: flex;
		align-items: center;
		gap: 0.65rem;
		min-height: 40px;
		padding: 0.45rem 0.75rem;
		border-radius: var(--radius-sm);
		font-size: var(--text-sm);
		color: var(--text-secondary);
		cursor: pointer;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);
	}

	.dropdown__option--highlighted {
		background-color: var(--bg-elevated);
		color: var(--text-primary);
	}

	.dropdown__option--selected {
		color: var(--text-primary);
		font-weight: 500;
	}

	.option-box {
		width: 18px;
		height: 18px;
		border-radius: 5px;
		border: 1.5px solid var(--border-strong);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);
	}

	.option-box--checked {
		background-color: var(--color-primary);
		border-color: var(--color-primary);
		color: var(--color-primary-ink);
	}

	.option-label {
		flex: 1;
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.dropdown__empty {
		padding: 0.75rem;
		font-size: var(--text-sm);
		color: var(--text-muted);
		text-align: center;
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
