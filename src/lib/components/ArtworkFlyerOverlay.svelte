<script lang="ts">
	import { browser } from '$app/environment';
	import { artworkTransition } from '$lib/stores/artworkTransition.svelte';

	let imgEl = $state<HTMLImageElement | null>(null);
	let backdropOpaque = $state(false);
	let animatedKey = '';

	// Smoothly fade backdrop IN during 'covering' -> 'waiting-target', then OUT during 'flying'
	$effect(() => {
		const state = artworkTransition.active;
		if (!state) {
			backdropOpaque = false;
			animatedKey = '';
			return;
		}

		if (state.phase === 'covering') {
			backdropOpaque = false;
			requestAnimationFrame(() => {
				if (artworkTransition.active?.phase === 'covering') {
					backdropOpaque = true;
				}
			});
		} else if (state.phase === 'waiting-target') {
			backdropOpaque = true;
		} else if (state.phase === 'flying' || state.phase === 'handing-off') {
			backdropOpaque = false;
		}
	});

	$effect(() => {
		const state = artworkTransition.active;
		const el = imgEl;

		if (!state || state.phase !== 'flying' || !state.toRect || !el) return;

		const runKey = `${state.direction}:${state.artworkId}:${state.toRect.left}:${state.toRect.top}`;
		if (animatedKey === runKey) return;
		animatedKey = runKey;

		const reduced =
			browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		if (reduced || state.fromRect.width <= 0 || state.fromRect.height <= 0) {
			artworkTransition.completeFlight();
			return;
		}

		const dx = state.toRect.left - state.fromRect.left;
		const dy = state.toRect.top - state.fromRect.top;
		const sx = state.toRect.width / state.fromRect.width;
		const sy = state.toRect.height / state.fromRect.height;

		const anim = el.animate(
			[
				{ transform: 'translate3d(0px, 0px, 0) scale(1, 1)' },
				{
					transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`
				}
			],
			{
				duration: 340,
				easing: 'cubic-bezier(0.25, 0.75, 0.25, 1)',
				fill: 'forwards'
			}
		);

		anim.onfinish = () => {
			artworkTransition.completeFlight();
		};
		anim.oncancel = () => {
			artworkTransition.completeFlight();
		};
	});
</script>

{#if artworkTransition.active}
	<div class="flyer-layer" aria-hidden="true">
		<div
			class={[
				'flyer-backdrop',
				artworkTransition.active.direction === 'to-hall' && 'flyer-backdrop--hall',
				backdropOpaque && 'flyer-backdrop--opaque'
			]}
		></div>

		<img
			bind:this={imgEl}
			class="flyer-img"
			src={artworkTransition.active.imageUrl}
			alt={artworkTransition.active.alt}
			style:left="{artworkTransition.active.fromRect.left}px"
			style:top="{artworkTransition.active.fromRect.top}px"
			style:width="{artworkTransition.active.fromRect.width}px"
			style:height="{artworkTransition.active.fromRect.height}px"
		/>
	</div>
{/if}

<style>
	.flyer-layer {
		position: fixed;
		inset: 0;
		z-index: 90;
		pointer-events: none;
	}

	.flyer-backdrop {
		position: absolute;
		inset: 0;
		background-color: var(--bg-base);
		opacity: 0;
		transition: opacity 220ms var(--ease-out);
	}

	.flyer-backdrop--hall {
		background-color: #1a1a1a;
	}

	.flyer-backdrop--opaque {
		opacity: 1;
		transition: opacity 150ms ease-out;
	}

	.flyer-img {
		position: fixed;
		z-index: 2;
		transform-origin: top left;
		object-fit: cover;
		will-change: transform;
		box-shadow: 0 18px 48px rgba(0, 0, 0, 0.45);
	}

	@media (prefers-reduced-motion: reduce) {
		.flyer-backdrop {
			transition: none;
		}
	}
</style>
