const INTERACTIVE_SELECTOR =
	'a, button, input, textarea, select, [contenteditable="true"], [role="button"], [role="link"]';

const FOCUSABLE_SELECTOR =
	'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Returns true if the event target is inside an interactive control
 * (link, button, input, textarea, select, or contenteditable element).
 */
export function isInteractiveTarget(target: EventTarget | null): boolean {
	if (!(target instanceof HTMLElement)) return false;
	if (target.isContentEditable) return true;
	return Boolean(target.closest(INTERACTIVE_SELECTOR));
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
	return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
		const style = window.getComputedStyle(el);
		return style.display !== 'none' && style.visibility !== 'hidden';
	});
}

/**
 * Moves focus into `dialogEl` on open, traps Tab/Shift+Tab within it,
 * and restores focus to the previously focused element on cleanup.
 */
export function trapDialogFocus(dialogEl: HTMLElement, onEscape?: () => void): () => void {
	const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;

	const rafId = requestAnimationFrame(() => {
		if (!dialogEl.isConnected) return;
		const focusables = getFocusableElements(dialogEl);
		if (focusables.length > 0) {
			focusables[0].focus();
		} else {
			dialogEl.focus();
		}
	});

	const handleKeydown = (e: KeyboardEvent) => {
		if (e.key === 'Escape' && onEscape) {
			e.preventDefault();
			e.stopPropagation();
			onEscape();
			return;
		}
		if (e.key !== 'Tab') return;

		const focusables = getFocusableElements(dialogEl);
		if (focusables.length === 0) {
			e.preventDefault();
			dialogEl.focus();
			return;
		}

		const first = focusables[0];
		const last = focusables[focusables.length - 1];
		const active = document.activeElement as HTMLElement | null;

		if (e.shiftKey) {
			if (!active || active === first || !dialogEl.contains(active)) {
				e.preventDefault();
				last.focus();
			}
		} else if (!active || active === last || !dialogEl.contains(active)) {
			e.preventDefault();
			first.focus();
		}
	};

	dialogEl.addEventListener('keydown', handleKeydown);

	return () => {
		cancelAnimationFrame(rafId);
		dialogEl.removeEventListener('keydown', handleKeydown);
		if (previousFocus && previousFocus.isConnected) {
			previousFocus.focus();
		}
	};
}
