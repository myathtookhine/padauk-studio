<script lang="ts">
	import ShoppingBag from 'phosphor-svelte/lib/ShoppingBag';
	import EmptyState from '$components/ui/EmptyState.svelte';
</script>

<div class="products-admin">
	<header class="page-head">
		<h1>Products</h1>
		<p>Manage prints, editions, and studio products. Coming soon.</p>
	</header>

	<div class="products-admin__empty">
		<EmptyState
			title="No products yet"
			subtitle="This section is reserved for future prints, originals, and studio editions."
		>
			{#snippet icon()}
				<ShoppingBag size={26} weight="duotone" />
			{/snippet}
		</EmptyState>
	</div>
</div>

<style>
	.products-admin {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.page-head {
		display: flex;
		flex-direction: column;
		gap: 0.3rem;
	}

	.page-head h1 {
		font-size: var(--text-2xl);
		font-weight: 600;
		letter-spacing: -0.02em;
	}

	.page-head p {
		color: var(--text-secondary);
		font-size: var(--text-sm);
	}

	.products-admin__empty {
		padding: 2rem 0;
	}
</style>
