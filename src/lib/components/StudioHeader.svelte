<script lang="ts">
	import BrandLogo from '$components/BrandLogo.svelte';
	import { studioConfig } from '$lib/config/studio.config';
</script>

<header class="site-header">
	<div class="site-header__inner">
		<a href="/" class="site-header__brand" aria-label="{studioConfig.name} Home">
			<BrandLogo variant="white" size="md" />
		</a>
	</div>
</header>

<style>
	.site-header {
		position: sticky;
		top: 0;
		z-index: 30;
		background-color: rgba(30, 30, 30, 0.88);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border-bottom: 1px solid var(--border-subtle);
	}

	.site-header__inner {
		max-width: var(--container-max);
		margin: 0 auto;
		height: var(--nav-height);
		padding: 0 1rem;
		display: flex;
		align-items: center;
		justify-content: center;
	}

	@media (min-width: 1024px) {
		.site-header__inner {
			padding: 0 1.75rem;
		}
	}

	.site-header__brand {
		display: inline-flex;
		align-items: center;
	}
</style>
