<script lang="ts">
	export interface TabItem {
		id: string;
		label: string;
		count?: number;
	}

	interface Props {
		items: TabItem[];
		active: string;
		variant?: 'minimal' | 'underline' | 'pill';
		onchange?: (id: string) => void;
	}

	let { items, active = $bindable(), variant = 'minimal', onchange }: Props = $props();

	let scroller = $state<HTMLDivElement | null>(null);
	let canScrollRight = $state(false);

	function updateScrollFade() {
		if (!scroller) return;
		canScrollRight = scroller.scrollWidth - scroller.clientWidth - scroller.scrollLeft > 2;
	}

	$effect(() => {
		// Re-run whenever items change
		void items.length;
		updateScrollFade();
		if (!scroller || typeof ResizeObserver === 'undefined') return;
		const observer = new ResizeObserver(updateScrollFade);
		observer.observe(scroller);
		return () => observer.disconnect();
	});

	function select(id: string) {
		active = id;
		onchange?.(id);
	}
</script>

<div class={['tabs-wrap', canScrollRight && 'tabs-wrap--fade-right']}>
	<div
		class="tabs tabs--{variant}"
		role="tablist"
		bind:this={scroller}
		onscroll={updateScrollFade}
	>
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
</div>

<style>
	.tabs-wrap {
		position: relative;
		max-width: 100%;
		min-width: 0;
	}

	.tabs-wrap--fade-right::after {
		content: '';
		position: absolute;
		top: 0;
		right: 0;
		bottom: 0;
		width: 36px;
		pointer-events: none;
		background: linear-gradient(to right, rgba(30, 30, 30, 0), var(--bg-base));
	}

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
		padding: 0;
	}

	.tabs--underline {
		gap: 0;
		border-bottom: 1px solid var(--border-subtle);
	}

	.tabs--pill {
		gap: 0.5rem;
		padding: 0;
	}

	.tab {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		min-height: 44px;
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
		padding: 0.65rem 1rem;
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

	.tabs--pill .tab {
		min-height: 34px;
		padding: 0 1.15rem;
		border-radius: var(--radius-pill);
		font-size: 0.8125rem;
		line-height: 1.25;
		background: rgba(38, 38, 38, 0.7);
		backdrop-filter: blur(14px) saturate(150%);
		-webkit-backdrop-filter: blur(14px) saturate(150%);
		border: 1px solid rgba(255, 255, 255, 0.12);
		box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
		color: var(--text-secondary);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background: rgba(54, 54, 54, 0.85);
			border-color: rgba(255, 255, 255, 0.22);
			color: var(--text-primary);
		}
	}

	.tabs--pill .tab--active {
		background: var(--color-primary);
		border-color: var(--color-primary);
		box-shadow: 0 4px 16px rgba(250, 179, 4, 0.28);
		color: var(--color-primary-ink);
		font-weight: 600;

		&:hover {
			background: var(--color-primary-hover);
			border-color: var(--color-primary-hover);
			color: var(--color-primary-ink);
		}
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
