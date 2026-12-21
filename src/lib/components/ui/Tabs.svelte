<script lang="ts">
	export interface TabItem {
		id: string;
		label: string;
		count?: number;
	}

	interface Props {
		items: TabItem[];
		active: string;
		variant?: 'minimal' | 'underline';
		onchange?: (id: string) => void;
	}

	let { items, active = $bindable(), variant = 'minimal', onchange }: Props = $props();

	function select(id: string) {
		active = id;
		onchange?.(id);
	}
</script>

<div class="tabs tabs--{variant}" role="tablist">
	{#each items as item (item.id)}
		<button
			type="button"
			role="tab"
			aria-selected={active === item.id}
			class={['tab', active === item.id && 'tab--active']}
			onclick={() => select(item.id)}
		>
			<span>{item.label}</span>
			{#if item.count !== undefined}
				<span class="tab__count">{item.count}</span>
			{/if}
		</button>
	{/each}
</div>

<style>
	.tabs {
		display: flex;
		align-items: center;
		overflow-x: auto;
		scrollbar-width: none;
		-ms-overflow-style: none;

		&::-webkit-scrollbar {
			display: none;
		}
	}

	.tabs--minimal {
		gap: 1.5rem;
		padding: 0.25rem 0;
	}

	.tabs--underline {
		gap: 0;
		border-bottom: 1px solid var(--border-subtle);
	}

	.tab {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		font-family: var(--font-body);
		font-size: var(--text-base);
		font-weight: 500;
		color: var(--text-muted);
		white-space: nowrap;
		transition: color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-secondary);
		}
	}

	.tab--active {
		color: var(--text-primary);
		font-weight: 600;
	}

	.tabs--underline .tab {
		flex: 1;
		padding: 0.85rem 1rem;
	}

	.tabs--underline .tab--active::after {
		content: '';
		position: absolute;
		left: 0;
		right: 0;
		bottom: -1px;
		height: 2px;
		background-color: var(--color-primary);
		border-radius: 2px;
	}

	.tab__count {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 20px;
		height: 20px;
		padding: 0 0.4rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}

	.tab--active .tab__count {
		color: var(--text-primary);
		border-color: var(--border-default);
	}
</style>
