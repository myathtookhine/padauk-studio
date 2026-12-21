<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		subtitle?: string;
		icon?: Snippet;
		action?: Snippet;
	}

	let { title, subtitle, icon, action }: Props = $props();
</script>

<div class="empty">
	{#if icon}
		<div class="empty__icon">{@render icon()}</div>
	{/if}

	<h3 class="empty__title">{title}</h3>

	{#if subtitle}
		<p class="empty__subtitle">{subtitle}</p>
	{/if}

	{#if action}
		<div class="empty__action">{@render action()}</div>
	{/if}
</div>

<style>
	.empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
		padding: 3rem 1.5rem;
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
	}

	.empty__icon {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 56px;
		height: 56px;
		border-radius: var(--radius-md);
		background-color: var(--bg-elevated);
		color: var(--color-primary);
		margin-bottom: 1.15rem;
	}

	.empty__title {
		font-family: var(--font-display);
		font-size: var(--text-lg);
		font-weight: 600;
		color: var(--text-primary);
		margin-bottom: 0.45rem;
	}

	.empty__subtitle {
		max-width: 34ch;
		font-size: var(--text-sm);
		color: var(--text-muted);
		line-height: 1.55;
	}

	.empty__action {
		margin-top: 1.5rem;
	}
</style>
