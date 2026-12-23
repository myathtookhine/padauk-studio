<script lang="ts">
	interface Props {
		narrow?: boolean;
	}

	let { narrow = false }: Props = $props();
</script>

<footer class={['studio-footer', narrow && 'studio-footer--narrow']}>
	<div class="studio-footer__inner">
		<p>Studio of Artist MHK</p>
	</div>
</footer>

<style>
	.studio-footer {
		width: 100%;
		max-width: var(--container-max);
		margin: auto auto 0;
		padding: 0 1rem;
	}

	.studio-footer--narrow {
		max-width: 960px;
	}

	.studio-footer__inner {
		padding: 1.35rem 0 1.5rem;
		border-top: 1px solid var(--border-subtle);
		text-align: center;
	}

	.studio-footer p {
		font-size: var(--text-xs);
		color: var(--text-muted);
		letter-spacing: 0.02em;
	}

	@media (min-width: 768px) {
		.studio-footer {
			padding: 0 1.75rem;
		}
	}
</style>
