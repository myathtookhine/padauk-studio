<script lang="ts">
	interface Props {
		narrow?: boolean;
		hasBottomNav?: boolean;
	}

	let { narrow = false, hasBottomNav = true }: Props = $props();
</script>

<footer class={['studio-footer', narrow && 'studio-footer--narrow', hasBottomNav && 'studio-footer--bottom-nav']}>
	<div class="studio-footer__inner">
		<p>Online Studio of Artist MHK</p>
	</div>
</footer>

<style>
	.studio-footer {
		width: 100%;
		max-width: var(--container-max);
		align-self: center;
		margin-top: auto;
		margin-inline: auto;
		padding: 0 1rem;
	}

	.studio-footer--narrow {
		max-width: 960px;
	}

	.studio-footer__inner {
		padding: 1.15rem 1.1rem 1.25rem;
		border: 1px solid var(--border-subtle);
		border-bottom: none;
		border-radius: var(--radius-sm) var(--radius-sm) 0 0;
		text-align: center;
	}

	.studio-footer--bottom-nav .studio-footer__inner {
		padding-bottom: calc(64px + env(safe-area-inset-bottom) + 1.5rem);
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

		.studio-footer__inner,
		.studio-footer--bottom-nav .studio-footer__inner {
			padding: 1.2rem 1.4rem 1.3rem;
		}
	}
</style>
