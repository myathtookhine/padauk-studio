<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		label?: string;
		hint?: string;
		children: Snippet;
	}

	let { label, hint, children }: Props = $props();
</script>

<div class="group">
	{#if label || hint}
		<div class="group__header">
			{#if label}
				<span class="group__label">{label}</span>
			{/if}
			{#if hint}
				<span class="group__hint">{hint}</span>
			{/if}
		</div>
	{/if}

	<div class="group__body">
		{@render children()}
	</div>
</div>

<style>
	.group {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
		width: 100%;
	}

	.group__header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0 0.15rem;
	}

	.group__label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
	}

	.group__hint {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.group__body {
		background-color: var(--bg-surface);
		border-radius: var(--radius-md);
		overflow: hidden;
		border: 1px solid var(--border-subtle);
	}

	.group__body :global(> * + *) {
		border-top: 1px solid var(--border-subtle);
	}
</style>
