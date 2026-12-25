<script lang="ts">
	import { browser } from '$app/environment';
	import { getAudioAnalyser, sampleToneBands } from '$lib/utils/audioAnalyser';

	interface Props {
		/** Any HTMLAudioElement (MP3, WAV, OGG, WebM, uploaded blob URL, etc.) */
		audio: HTMLAudioElement | null;
		/** Whether the audio is currently playing */
		active: boolean;
		/** Number of frequency bars (default 4) */
		bars?: number;
		/** SVG width/height in pixels (default 18) */
		size?: number;
		/** Bar fill color (default currentColor) */
		color?: string;
	}

	let {
		audio,
		active,
		bars = 4,
		size = 18,
		color = 'currentColor'
	}: Props = $props();

	let levels = $state<number[]>([]);

	$effect(() => {
		if (levels.length !== bars) {
			levels = Array.from({ length: bars }, (_, idx) => 0.24 + ((idx % 2) * 0.12));
		}
	});

	$effect(() => {
		if (!browser || !active) {
			levels = Array.from({ length: bars }, () => 0.22);
			return;
		}

		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reduced) {
			levels = Array.from({ length: bars }, (_, idx) => (idx % 2 === 0 ? 0.45 : 0.72));
			return;
		}

		const handle = audio ? getAudioAnalyser(audio) : null;
		handle?.resume();

		let rafId = 0;
		const target = new Array<number>(bars).fill(0.22);
		const smooth = Array.from({ length: bars }, () => 0.22);
		let silentFrames = 0;

		const tick = (now: number) => {
			let hasRealSignal = false;
			if (handle) {
				handle.analyser.getByteFrequencyData(handle.dataArray);
				hasRealSignal = sampleToneBands(handle.dataArray, bars, target);
			}

			if (hasRealSignal) {
				silentFrames = 0;
			} else {
				silentFrames += 1;
			}

			// Graceful fallback pulse if audio is cross-origin restricted or fading in
			const useFallback = !handle || silentFrames > 25;
			if (useFallback) {
				const t = now / 1000;
				for (let i = 0; i < bars; i++) {
					const wave =
						0.5 +
						0.3 * Math.sin(t * (3.1 + i * 0.85) + i * 1.4) +
						0.18 * Math.cos(t * (5.2 - i * 0.4) + i);
					target[i] = Math.max(0.18, Math.min(0.92, wave));
				}
			}

			for (let i = 0; i < bars; i++) {
				// Fast attack, smooth decay for natural musical feel
				const rate = target[i] > smooth[i] ? 0.36 : 0.16;
				smooth[i] += (target[i] - smooth[i]) * rate;
			}

			levels = [...smooth];
			rafId = requestAnimationFrame(tick);
		};

		rafId = requestAnimationFrame(tick);
		return () => {
			if (rafId) cancelAnimationFrame(rafId);
		};
	});

	const barWidth = $derived(Math.max(2, Math.min(3.4, 15 / Math.max(1, bars))));
	const gap = $derived(bars > 1 ? (18 - barWidth * bars) / (bars - 1) : 0);
	const barRects = $derived(
		levels.map((level, idx) => {
			const h = Math.max(3, level * 18);
			return {
				idx,
				x: 3 + idx * (barWidth + gap),
				y: (24 - h) / 2,
				h
			};
		})
	);
</script>

<svg
	class="audio-tone-svg"
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	aria-hidden="true"
>
	{#each barRects as bar (bar.idx)}
		<rect
			x={bar.x}
			y={bar.y}
			width={barWidth}
			height={bar.h}
			rx={barWidth / 2}
			fill={color}
		/>
	{/each}
</svg>

<style>
	.audio-tone-svg {
		display: block;
		flex-shrink: 0;
	}
</style>
