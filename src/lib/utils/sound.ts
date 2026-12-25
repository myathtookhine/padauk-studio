import { browser } from '$app/environment';

let clickAudio: HTMLAudioElement | null = null;

/**
 * Plays a subtle tactile click sound for primary UI switches & tabs.
 * Fails silently if autoplay is blocked or audio is unavailable.
 */
export function playUiClick(volume = 0.42): void {
	if (!browser) return;
	try {
		if (!clickAudio) {
			clickAudio = new Audio('/audio/mode-click.mp3');
			clickAudio.preload = 'auto';
		}
		clickAudio.volume = volume;
		clickAudio.currentTime = 0;
		void clickAudio.play().catch(() => {});
	} catch {
		// Ignore audio playback errors
	}
}

let synthCtx: AudioContext | null = null;

/**
 * Synthesizes a cute, expressive BB/R2-style droid chirp via Web Audio API.
 * Zero external audio files required; fails silently if blocked.
 */
export function playDroidChirp(mood: 'happy' | 'curious' | 'dance' = 'happy'): void {
	if (!browser) return;
	try {
		const AudioCtx =
			window.AudioContext ||
			(window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtx) return;
		if (!synthCtx) synthCtx = new AudioCtx();
		if (synthCtx.state === 'suspended') {
			void synthCtx.resume().catch(() => {});
		}

		const now = synthCtx.currentTime;
		const patterns: Record<typeof mood, Array<[number, number, number, number]>> = {
			// [startOffset, duration, startFreqHz, endFreqHz]
			happy: [
				[0.0, 0.085, 760, 1340],
				[0.095, 0.075, 1180, 1680],
				[0.18, 0.11, 1480, 1960]
			],
			curious: [
				[0.0, 0.09, 680, 960],
				[0.105, 0.12, 860, 1420]
			],
			dance: [
				[0.0, 0.07, 880, 1320],
				[0.08, 0.07, 1100, 880],
				[0.16, 0.09, 1320, 1760],
				[0.26, 0.08, 1560, 2080]
			]
		};

		for (const [offset, dur, f0, f1] of patterns[mood]) {
			const osc = synthCtx.createOscillator();
			const gain = synthCtx.createGain();
			osc.type = 'sine';
			osc.frequency.setValueAtTime(f0, now + offset);
			osc.frequency.exponentialRampToValueAtTime(f1, now + offset + dur);

			gain.gain.setValueAtTime(0.0001, now + offset);
			gain.gain.exponentialRampToValueAtTime(0.11, now + offset + 0.014);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + offset + dur);

			osc.connect(gain);
			gain.connect(synthCtx.destination);
			osc.start(now + offset);
			osc.stop(now + offset + dur + 0.01);
		}
	} catch {
		// Ignore Web Audio errors
	}
}

/**
 * Synthesizes a dreamy resonant cosmic chime when opening or entering the universe door portal.
 */
export function playPortalSound(type: 'open' | 'enter'): void {
	if (!browser) return;
	try {
		const AudioCtx =
			window.AudioContext ||
			(window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
		if (!AudioCtx) return;
		if (!synthCtx) synthCtx = new AudioCtx();
		if (synthCtx.state === 'suspended') {
			void synthCtx.resume().catch(() => {});
		}

		const now = synthCtx.currentTime;
		const notes =
			type === 'open'
				? [220, 329.63, 440, 554.37] // warm shimmering A-major cosmic chord
				: [329.63, 440, 554.37, 659.25, 880]; // ascending warp chime into Hallway

		notes.forEach((freq, idx) => {
			if (!synthCtx) return;
			const osc = synthCtx.createOscillator();
			const gain = synthCtx.createGain();
			osc.type = 'sine';
			const start = now + idx * (type === 'open' ? 0.075 : 0.05);
			const dur = type === 'open' ? 1.15 : 0.75;
			osc.frequency.setValueAtTime(freq, start);
			osc.frequency.exponentialRampToValueAtTime(freq * (type === 'open' ? 1.01 : 1.06), start + dur);

			gain.gain.setValueAtTime(0.0001, start);
			gain.gain.exponentialRampToValueAtTime(0.065, start + 0.09);
			gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

			osc.connect(gain);
			gain.connect(synthCtx.destination);
			osc.start(start);
			osc.stop(start + dur + 0.02);
		});
	} catch {
		// Ignore Web Audio errors
	}
}
