<script lang="ts">
	import { browser } from '$app/environment';
	import { artworkTransition } from '$lib/stores/artworkTransition.svelte';

	let imgEl = $state<HTMLImageElement | null>(null);
	let animatedKey = '';

	$effect(() => {
		const state = artworkTransition.active;
		const el = imgEl;

		if (!state) {
			animatedKey = '';
			return;
		}

		if (state.phase !== 'flying' || !state.toRect || !el) return;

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
				{ transform: `translate3d(${dx.toFixed(2)}px, ${dy.toFixed(2)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})` }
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
	<div
		class={[
			'flyer-layer',
			artworkTransition.active.phase === 'settling' && 'flyer-layer--settling'
		]}
		aria-hidden="true"
	>
		<div
			class={[
				'flyer-backdrop',
				artworkTransition.active.direction === 'to-detail' && 'flyer-backdrop--to-detail',
				artworkTransition.active.direction === 'to-hall' && 'flyer-backdrop--to-hall',
				artworkTransition.active.phase === 'flying' && 'flyer-backdrop--flying',
				artworkTransition.active.phase === 'settling' && 'flyer-backdrop--settling'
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
		opacity: 1;
		transition: opacity 150ms ease-out;
	}

	.flyer-layer--settling {
		opacity: 0;
	}

	.flyer-backdrop {
		position: absolute;
		inset: 0;
		background-color: var(--bg-base);
		transition: opacity 320ms var(--ease-out);
	}

	.flyer-backdrop--to-detail {
		opacity: 0.92;
	}

	.flyer-backdrop--to-detail.flyer-backdrop--flying {
		opacity: 0;
	}

	.flyer-backdrop--to-hall {
		opacity: 0.96;
	}

	.flyer-backdrop--to-hall.flyer-backdrop--flying,
	.flyer-backdrop--to-hall.flyer-backdrop--settling {
		opacity: 0;
	}

	.flyer-img {
		position: fixed;
		transform-origin: top left;
		object-fit: cover;
		will-change: transform;
		box-shadow: 0 18px 48px rgba(0, 0, 0, 0.52);
	}
</style>
