import { browser } from '$app/environment';

export interface AudioAnalyserHandle {
	analyser: AnalyserNode;
	dataArray: Uint8Array<ArrayBuffer>;
	resume: () => void;
}

const analyserRegistry = new WeakMap<HTMLAudioElement, AudioAnalyserHandle | null>();
let sharedAudioContext: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
	if (!browser) return null;
	if (sharedAudioContext) return sharedAudioContext;
	const AudioCtx =
		window.AudioContext ||
		(window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
	if (!AudioCtx) return null;
	sharedAudioContext = new AudioCtx();
	return sharedAudioContext;
}

/**
 * Safely attaches a Web Audio API AnalyserNode to any HTMLAudioElement (MP3, WAV, OGG, WebM, etc.).
 * Reuses a WeakMap registry so calling it across multiple components or re-mounts never throws
 * `InvalidStateError` from duplicate `createMediaElementSource` calls.
 */
export function getAudioAnalyser(audioEl: HTMLAudioElement): AudioAnalyserHandle | null {
	if (!browser) return null;
	if (analyserRegistry.has(audioEl)) {
		return analyserRegistry.get(audioEl) ?? null;
	}

	try {
		const ctx = getAudioContext();
		if (!ctx) {
			analyserRegistry.set(audioEl, null);
			return null;
		}

		const source = ctx.createMediaElementSource(audioEl);
		const analyser = ctx.createAnalyser();
		analyser.fftSize = 128; // 64 frequency bins — fast & responsive for musical tone bars
		analyser.smoothingTimeConstant = 0.78;

		source.connect(analyser);
		analyser.connect(ctx.destination);

		const handle: AudioAnalyserHandle = {
			analyser,
			dataArray: new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount)),
			resume: () => {
				if (ctx.state === 'suspended') {
					void ctx.resume();
				}
			}
		};
		analyserRegistry.set(audioEl, handle);
		return handle;
	} catch {
		analyserRegistry.set(audioEl, null);
		return null;
	}
}

/**
 * Samples `barCount` musically-weighted frequency bands (bass -> mids -> treble)
 * into normalized [0.12 .. 1] bar heights.
 */
export function sampleToneBands(
	data: Uint8Array,
	barCount: number,
	out: number[]
): boolean {
	const binCount = data.length;
	if (binCount === 0 || barCount <= 0) return false;

	// Focus on audible musical range (roughly 60Hz - 8kHz in a 64-bin FFT @ 44.1/48kHz -> bins 1..30)
	const minBin = 1;
	const maxBin = Math.min(binCount - 1, 30);
	const span = Math.max(1, maxBin - minBin);
	let hasSignal = false;

	for (let i = 0; i < barCount; i++) {
		// Logarithmic spacing so bass, chords, and hi-hats each get dedicated bars
		const startFrac = Math.pow(i / barCount, 1.35);
		const endFrac = Math.pow((i + 1) / barCount, 1.35);
		const bStart = minBin + Math.floor(startFrac * span);
		const bEnd = Math.max(bStart + 1, minBin + Math.ceil(endFrac * span));

		let sum = 0;
		let count = 0;
		for (let b = bStart; b < bEnd && b < binCount; b++) {
			sum += data[b];
			count += 1;
		}
		const avg = count > 0 ? sum / count / 255 : 0;
		if (avg > 0.015) hasSignal = true;

		// Slight gentle boost for upper-mid/treble bars so lofi warmth feels balanced
		const boost = 1 + (i / Math.max(1, barCount - 1)) * 0.35;
		out[i] = Math.max(0.14, Math.min(1, Math.pow(avg * boost, 0.85)));
	}

	return hasSignal;
}
