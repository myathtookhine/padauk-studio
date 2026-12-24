import { browser } from '$app/environment';

const AUDIO_SRC = '/audio/studio-lofi.mp3';
const SESSION_PAUSED_KEY = 'padauk_studio_lofi_paused';
const TARGET_VOLUME = 0.42;
const FADE_IN_MS = 1000;
const FADE_OUT_MS = 320;

class StudioLofiStore {
	isPlaying = $state(false);
	userPaused = $state(false);
	awaitingGesture = $state(false);

	private audio: HTMLAudioElement | null = null;
	private inStudio = false;
	private isFadingOut = false;
	private fadeRafId: number | null = null;
	private gestureBound = false;
	private visibilityBound = false;

	constructor() {
		if (browser) {
			try {
				this.userPaused = sessionStorage.getItem(SESSION_PAUSED_KEY) === '1';
			} catch {
				this.userPaused = false;
			}
		}
	}

	private ensureAudio(): HTMLAudioElement | null {
		if (!browser) return null;
		if (this.audio) return this.audio;

		const el = new Audio(AUDIO_SRC);
		el.loop = true;
		el.preload = 'auto';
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

	private handleFirstGesture = (event: Event) => {
		if (!this.inStudio || this.userPaused) {
			this.unbindGestureListeners();
			return;
		}

		const target = event.target as HTMLElement | null;
		if (target?.closest?.('[data-lofi-toggle]')) {
			this.unbindGestureListeners();
			return;
		}

		this.unbindGestureListeners();
		void this.startPlayback(true);
	};

	private bindGestureListeners() {
		if (!browser || this.gestureBound) return;
		this.gestureBound = true;
		this.awaitingGesture = true;
		window.addEventListener('pointerdown', this.handleFirstGesture, { capture: true, passive: true });
		window.addEventListener('touchend', this.handleFirstGesture, { capture: true, passive: true });
		window.addEventListener('click', this.handleFirstGesture, { capture: true, passive: true });
		window.addEventListener('keydown', this.handleFirstGesture, { capture: true, passive: true });
	}

	private unbindGestureListeners() {
		if (!browser || !this.gestureBound) return;
		this.gestureBound = false;
		this.awaitingGesture = false;
		window.removeEventListener('pointerdown', this.handleFirstGesture, { capture: true });
		window.removeEventListener('touchend', this.handleFirstGesture, { capture: true });
		window.removeEventListener('click', this.handleFirstGesture, { capture: true });
		window.removeEventListener('keydown', this.handleFirstGesture, { capture: true });
	}

	private handleVisibilityChange = () => {
		if (!browser || !this.audio) return;
		if (document.hidden) {
			if (!this.audio.paused) {
				this.fadeOutAndPause();
			}
		} else if (this.inStudio && !this.userPaused) {
			void this.startPlayback(true);
		}
	};

	private bindVisibility() {
		if (!browser || this.visibilityBound) return;
		this.visibilityBound = true;
		document.addEventListener('visibilitychange', this.handleVisibilityChange);
	}

	private async startPlayback(allowGestureFallback: boolean) {
		const el = this.ensureAudio();
		if (!el || !this.inStudio) return;

		this.cancelFade();
		this.awaitingGesture = false;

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
			if (allowGestureFallback && this.inStudio && !this.userPaused) {
				this.bindGestureListeners();
			}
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

	private persistPaused(paused: boolean) {
		if (!browser) return;
		try {
			if (paused) {
				sessionStorage.setItem(SESSION_PAUSED_KEY, '1');
			} else {
				sessionStorage.removeItem(SESSION_PAUSED_KEY);
			}
		} catch {
			// Ignore storage errors
		}
	}

	enterStudio() {
		if (!browser) return;
		this.inStudio = true;
		this.ensureAudio();
		if (!this.userPaused && !document.hidden) {
			void this.startPlayback(true);
		}
	}

	leaveStudio() {
		if (!browser) return;
		this.inStudio = false;
		this.unbindGestureListeners();
		this.fadeOutAndPause();
	}

	toggle() {
		if (!browser) return;
		this.unbindGestureListeners();
		if (this.isPlaying) {
			this.userPaused = true;
			this.persistPaused(true);
			this.fadeOutAndPause();
		} else {
			this.userPaused = false;
			this.persistPaused(false);
			this.inStudio = true;
			void this.startPlayback(false);
		}
	}
}

export const studioLofi = new StudioLofiStore();
