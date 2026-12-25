import { browser } from '$app/environment';
import { getAudioAnalyser } from '$lib/utils/audioAnalyser';

const AUDIO_SRC = '/audio/studio-lofi.mp3';
const TARGET_VOLUME = 0.42;
const FADE_IN_MS = 1000;
const FADE_OUT_MS = 320;

class StudioLofiStore {
	isPlaying = $state(false);
	userPaused = $state(true);
	audioElement = $state<HTMLAudioElement | null>(null);

	private audio: HTMLAudioElement | null = null;
	private inStudio = false;
	private isFadingOut = false;
	private fadeRafId: number | null = null;
	private visibilityBound = false;

	private ensureAudio(): HTMLAudioElement | null {
		if (!browser) return null;
		if (this.audio) return this.audio;

		const el = new Audio();
		el.crossOrigin = 'anonymous';
		el.src = AUDIO_SRC;
		el.loop = true;
		el.preload = 'none';
		el.volume = 0;

		el.addEventListener('play', () => {
			if (!this.isFadingOut) {
				this.isPlaying = true;
			}
		});

		el.addEventListener('pause', () => {
			this.isPlaying = false;
		});

		this.audio = el;
		this.audioElement = el;
		this.bindVisibility();
		return el;
	}

	private cancelFade() {
		if (this.fadeRafId !== null) {
			cancelAnimationFrame(this.fadeRafId);
			this.fadeRafId = null;
		}
		this.isFadingOut = false;
	}

	private fadeVolume(toVolume: number, durationMs: number, onComplete?: () => void) {
		const el = this.audio;
		if (!el) return;

		this.cancelFade();
		const fromVolume = el.volume;
		if (durationMs <= 0 || Math.abs(toVolume - fromVolume) < 0.005) {
			el.volume = toVolume;
			onComplete?.();
			return;
		}

		const startTime = performance.now();
		const step = (now: number) => {
			if (!this.audio) {
				this.fadeRafId = null;
				return;
			}
			const t = Math.min(1, (now - startTime) / durationMs);
			const eased = 1 - Math.pow(1 - t, 2);
			this.audio.volume = Math.max(0, Math.min(1, fromVolume + (toVolume - fromVolume) * eased));
			if (t < 1) {
				this.fadeRafId = requestAnimationFrame(step);
			} else {
				this.fadeRafId = null;
				onComplete?.();
			}
		};

		this.fadeRafId = requestAnimationFrame(step);
	}

	private handleVisibilityChange = () => {
		if (!browser || !this.audio) return;
		if (document.hidden) {
			if (!this.audio.paused) {
				this.fadeOutAndPause();
			}
		} else if (this.inStudio && !this.userPaused) {
			void this.startPlayback();
		}
	};

	private bindVisibility() {
		if (!browser || this.visibilityBound) return;
		this.visibilityBound = true;
		document.addEventListener('visibilitychange', this.handleVisibilityChange);
	}

	private async startPlayback() {
		const el = this.ensureAudio();
		if (!el || !this.inStudio) return;

		this.cancelFade();
		getAudioAnalyser(el)?.resume();

		try {
			await el.play();
			if (!this.inStudio || this.userPaused) {
				el.pause();
				el.volume = 0;
				this.isPlaying = false;
				return;
			}
			this.isPlaying = true;
			this.fadeVolume(TARGET_VOLUME, FADE_IN_MS);
		} catch {
			this.isPlaying = false;
		}
	}

	private fadeOutAndPause() {
		const el = this.audio;
		if (!el) {
			this.isPlaying = false;
			return;
		}

		this.isPlaying = false;
		if (el.paused) {
			el.volume = 0;
			return;
		}

		this.isFadingOut = true;
		this.fadeVolume(0, FADE_OUT_MS, () => {
			this.isFadingOut = false;
			if (this.audio && !this.isPlaying) {
				this.audio.pause();
			}
		});
	}

	/** Always start in paused state when entering the Studio room. */
	enterStudio() {
		if (!browser) return;
		this.inStudio = true;
		this.userPaused = true;
		this.fadeOutAndPause();
	}

	leaveStudio() {
		if (!browser) return;
		this.inStudio = false;
		this.userPaused = true;
		this.fadeOutAndPause();
	}

	toggle() {
		if (!browser) return;
		if (this.isPlaying) {
			this.userPaused = true;
			this.fadeOutAndPause();
		} else {
			this.userPaused = false;
			this.inStudio = true;
			void this.startPlayback();
		}
	}
}

export const studioLofi = new StudioLofiStore();
