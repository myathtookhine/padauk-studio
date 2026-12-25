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
