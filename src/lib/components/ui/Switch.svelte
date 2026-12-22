<script lang="ts">
	interface Props {
		id?: string;
		label: string;
		description?: string;
		checked?: boolean;
		disabled?: boolean;
		onchange?: (checked: boolean) => void;
	}

	let {
		id,
		label,
		description,
		checked = $bindable(false),
		disabled = false,
		onchange
	}: Props = $props();

	const switchId = $derived(id ?? `switch-${label.toLowerCase().replace(/\s+/g, '-')}`);

	function toggle() {
		if (disabled) return;
		checked = !checked;
		onchange?.(checked);
	}
</script>

<div class="switch-row">
	<button
		id={switchId}
		type="button"
		role="switch"
		aria-checked={checked}
		aria-labelledby="{switchId}-label"
		{disabled}
		class={['switch', checked && 'switch--on']}
		onclick={toggle}
	>
		<span class="switch__track" aria-hidden="true">
			<span class="switch__thumb"></span>
		</span>
	</button>

	<label id="{switchId}-label" for={switchId} class="switch-copy">
		<span class="switch-copy__label">{label}</span>
		{#if description}
			<span class="switch-copy__desc">{description}</span>
		{/if}
	</label>
</div>

<style>
	.switch-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.switch {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 44px;
		min-height: 44px;
		padding: 0;
		flex-shrink: 0;

		&:disabled {
			opacity: 0.45;
			cursor: not-allowed;
		}
	}

	.switch__track {
		position: relative;
		width: 44px;
		height: 26px;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		border: 1px solid var(--border-strong);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);
	}

	.switch--on .switch__track {
		background-color: var(--color-primary);
		border-color: var(--color-primary);
	}

	.switch__thumb {
		position: absolute;
		top: 2px;
		left: 2px;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background-color: var(--text-primary);
		transition:
			transform var(--duration-fast) var(--ease-out),
			background-color var(--duration-fast) var(--ease-out);
	}

	.switch--on .switch__thumb {
		transform: translateX(18px);
		background-color: var(--color-primary-ink);
	}

	.switch-copy {
		display: flex;
		flex-direction: column;
		gap: 0.1rem;
		cursor: pointer;
	}

	.switch-copy__label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-primary);
	}

	.switch-copy__desc {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}
</style>
