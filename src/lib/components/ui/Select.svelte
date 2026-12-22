<script lang="ts">
	import CaretDown from 'phosphor-svelte/lib/CaretDown';
	import Check from 'phosphor-svelte/lib/Check';
	import type { FieldState } from '$components/ui/Input.svelte';

	export interface SelectOption {
		value: string;
		label: string;
	}

	interface Props {
		id?: string;
		label?: string;
		value?: string;
		options: SelectOption[];
		placeholder?: string;
		disabled?: boolean;
		error?: string;
		state?: FieldState;
		message?: string;
		onchange?: (value: string) => void;
	}

	let {
		id,
		label,
		value = $bindable(''),
		options,
		placeholder = 'Select an option',
		disabled = false,
		error,
		state: fieldState = 'default',
		message,
		onchange
	}: Props = $props();

	let open = $state(false);
	let highlightedIndex = $state(-1);
	let rootEl = $state<HTMLDivElement | null>(null);
	let triggerEl = $state<HTMLButtonElement | null>(null);

	const selectId = $derived(id ?? (label ? `select-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined));
	const resolvedState = $derived<FieldState>(error ? 'danger' : fieldState);
	const feedbackText = $derived(error || message || '');
	const selectedOption = $derived(options.find((opt) => opt.value === value) ?? null);

	function openMenu() {
		if (disabled) return;
		open = true;
		const idx = options.findIndex((o) => o.value === value);
		highlightedIndex = idx >= 0 ? idx : 0;
	}

	function closeMenu(returnFocus = false) {
		open = false;
		if (returnFocus) triggerEl?.focus();
	}

	function toggleMenu() {
		if (open) closeMenu();
		else openMenu();
	}

	function choose(opt: SelectOption) {
		value = opt.value;
		onchange?.(opt.value);
		closeMenu(true);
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
			if (options[highlightedIndex]) choose(options[highlightedIndex]);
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
		<label class="field__label" for={selectId}>{label}</label>
	{/if}

	<div class="dropdown">
		<button
			id={selectId}
			type="button"
			role="combobox"
			aria-expanded={open}
			aria-haspopup="listbox"
			aria-controls={selectId ? `${selectId}-listbox` : undefined}
			aria-invalid={resolvedState === 'danger' ? 'true' : undefined}
			{disabled}
			bind:this={triggerEl}
			class={[
				'dropdown__trigger',
				open && 'dropdown__trigger--open',
				resolvedState !== 'default' && `dropdown__trigger--${resolvedState}`
			]}
			onclick={toggleMenu}
			onkeydown={handleKeydown}
		>
			<span class={['dropdown__value', !selectedOption && 'dropdown__value--placeholder']}>
				{selectedOption ? selectedOption.label : placeholder}
			</span>
			<span class={['dropdown__caret', open && 'dropdown__caret--open']} aria-hidden="true">
				<CaretDown size={16} weight="bold" />
			</span>
		</button>

		{#if open}
			<ul
				id={selectId ? `${selectId}-listbox` : undefined}
				class="dropdown__menu"
				role="listbox"
				aria-label={label || placeholder}
			>
				{#if options.length === 0}
					<li class="dropdown__empty">No options available</li>
				{:else}
					{#each options as opt, i (opt.value)}
						<li
							role="option"
							aria-selected={opt.value === value}
							class={[
								'dropdown__option',
								opt.value === value && 'dropdown__option--selected',
								i === highlightedIndex && 'dropdown__option--highlighted'
							]}
							onmouseenter={() => (highlightedIndex = i)}
							onmousedown={(e) => {
								e.preventDefault();
								choose(opt);
							}}
						>
							<span>{opt.label}</span>
							{#if opt.value === value}
								<Check size={16} weight="bold" />
							{/if}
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
		padding: 0 1rem;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		border-radius: var(--radius-md);
		font-size: var(--text-base);
		color: var(--text-primary);
		text-align: left;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			box-shadow var(--duration-fast) var(--ease-out);

		&:hover:not(:disabled) {
			border-color: var(--border-strong);
		}

		&:disabled {
			opacity: 0.45;
			cursor: not-allowed;
		}
	}

	.dropdown__trigger--open {
		border-color: var(--color-primary);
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

	.dropdown__value {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.dropdown__value--placeholder {
		color: var(--text-muted);
	}

	.dropdown__caret {
		display: inline-flex;
		color: var(--text-muted);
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
		justify-content: space-between;
		gap: 0.5rem;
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
		color: var(--color-primary);
		font-weight: 600;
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
