<script lang="ts">
	interface Props {
		width?: string;
		height?: string;
		radius?: string;
	}

	let { width = '100%', height = '1rem', radius = 'var(--radius-sm)' }: Props = $props();
</script>

<div class="skeleton" style:width style:height style:border-radius={radius} aria-hidden="true"></div>

<style>
	.skeleton {
		background: linear-gradient(
			90deg,
			var(--bg-surface) 25%,
			var(--bg-elevated) 50%,
			var(--bg-surface) 75%
		);
		background-size: 200% 100%;
		animation: skeleton-shimmer 1.4s ease-in-out infinite;
	}

	@keyframes skeleton-shimmer {
		to {
			background-position: -200% 0;
		}
	}
</style>
