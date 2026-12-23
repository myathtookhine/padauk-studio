import { browser, dev } from '$app/environment';
import { getSupabase } from '$lib/supabase';
import { i18n } from '$lib/i18n/index.svelte';

export type TrackedPageType = 'gallery' | 'artwork' | 'lab' | 'about';

const SESSION_KEY = 'padauk_analytics_session_v1';
const SEEN_KEY = 'padauk_analytics_seen_v1';
const BOT_PATTERN = /bot|crawler|spider|slurp|headless|lighthouse|preview|facebookexternalhit|whatsapp/i;

const memorySeen = new Set<string>();
let memorySessionActive = false;

function readSeenSet(): Set<string> {
	if (!browser) return memorySeen;
	try {
		const raw = sessionStorage.getItem(SEEN_KEY);
		if (raw) {
			const list = JSON.parse(raw);
			if (Array.isArray(list)) {
				for (const item of list) {
					if (typeof item === 'string') memorySeen.add(item);
				}
			}
		}
	} catch {
		// Ignore storage access errors (private browsing / restricted iframes)
	}
	return memorySeen;
}

function markSeen(key: string): boolean {
	const seen = readSeenSet();
	if (seen.has(key)) return false;
	seen.add(key);
	if (browser) {
		try {
			const trimmed = Array.from(seen).slice(-200);
			sessionStorage.setItem(SEEN_KEY, JSON.stringify(trimmed));
		} catch {
			// Ignore storage quota / security errors
		}
	}
	return true;
}

function claimNewSession(): boolean {
	if (!browser) return false;
	if (memorySessionActive) return false;
	try {
		if (sessionStorage.getItem(SESSION_KEY) === '1') {
			memorySessionActive = true;
			return false;
		}
		sessionStorage.setItem(SESSION_KEY, '1');
	} catch {
		// Fallback to in-memory flag
	}
	memorySessionActive = true;
	return true;
}

function isLocalHostname(hostname: string): boolean {
	const h = hostname.toLowerCase();
	return (
		h === 'localhost' ||
		h === '127.0.0.1' ||
		h === '0.0.0.0' ||
		h === '[::1]' ||
		h === '::1' ||
		h.endsWith('.local') ||
		h.endsWith('.localhost')
	);
}

function normalizeReferrer(): string {
	if (!browser || !document.referrer) return 'Direct';
	try {
		const refUrl = new URL(document.referrer);
		if (refUrl.hostname.toLowerCase() === window.location.hostname.toLowerCase()) {
			return 'Direct';
		}

		let host = refUrl.hostname.toLowerCase().replace(/^www\./, '');
		if (host === 'm.facebook.com' || host === 'l.facebook.com' || host === 'lm.facebook.com' || host === 'web.facebook.com') {
			host = 'facebook.com';
		} else if (host === 'l.instagram.com' || host === 'm.instagram.com') {
			host = 'instagram.com';
		} else if (host === 'm.youtube.com' || host === 'youtu.be') {
			host = 'youtube.com';
		} else if (host === 't.co' || host === 'twitter.com' || host === 'mobile.twitter.com') {
			host = 'x.com';
		} else if (host === 'm.tiktok.com' || host === 'vm.tiktok.com' || host === 'vt.tiktok.com') {
			host = 'tiktok.com';
		} else if (host === 'lnkd.in') {
			host = 'linkedin.com';
		}

		return host.slice(0, 80) || 'Direct';
	} catch {
		return 'Direct';
	}
}

function getDeviceType(): 'mobile' | 'desktop' {
	if (!browser) return 'desktop';
	return window.innerWidth < 768 ? 'mobile' : 'desktop';
}

function isProductionTrackingAllowed(): boolean {
	if (!browser || dev) return false;
	if (!navigator.onLine) return false;
	if (isLocalHostname(window.location.hostname)) return false;
	if (window.location.pathname.startsWith('/admin')) return false;
	if (BOT_PATTERN.test(navigator.userAgent)) return false;
	return true;
}

async function getTrackableClient() {
	if (!isProductionTrackingAllowed()) return null;
	const supabase = getSupabase();
	if (!supabase) return null;

	try {
		const { data } = await supabase.auth.getSession();
		// Never count signed-in studio owner visits
		if (data.session?.user) return null;
	} catch {
		return null;
	}

	return supabase;
}

export function classifyPublicRoute(pathname: string): TrackedPageType | null {
	if (pathname === '/' || pathname === '') return 'gallery';
	if (pathname === '/lab') return 'lab';
	if (pathname === '/about') return 'about';
	if (pathname.startsWith('/artworks/') && pathname.length > '/artworks/'.length) return 'artwork';
	return null;
}

/**
 * Records a public page view (and visitor session metadata once per browser tab session).
 * Only fires in production for anonymous non-admin visitors.
 */
export async function trackPageView(pathname: string): Promise<void> {
	const pageType = classifyPublicRoute(pathname);
	if (!pageType) return;
	if (!isProductionTrackingAllowed()) return;

	const dedupeKey = `page:${pathname}`;
	if (!markSeen(dedupeKey)) return;

	const supabase = await getTrackableClient();
	if (!supabase) return;

	const isNewSession = claimNewSession();
	try {
		await supabase.rpc('record_page_view', {
			p_page_type: pageType,
			p_is_new_session: isNewSession,
			p_locale: i18n.locale,
			p_device: getDeviceType(),
			p_referrer: isNewSession ? normalizeReferrer() : 'Direct'
		});
	} catch {
		// Analytics must never interrupt the public experience
	}
}

/** Records a published artwork detail view (once per artwork per session). */
export async function trackArtworkView(artworkId: string): Promise<void> {
	if (!artworkId || !isProductionTrackingAllowed()) return;
	if (!markSeen(`art-view:${artworkId}`)) return;

	const supabase = await getTrackableClient();
	if (!supabase) return;

	try {
		await supabase.rpc('record_artwork_event', {
			p_artwork_id: artworkId,
			p_event: 'view'
		});
	} catch {
		// Silent fail
	}
}

/** Records an artwork fullscreen lightbox / zoom open (once per artwork per session). */
export async function trackArtworkLightbox(artworkId: string): Promise<void> {
	if (!artworkId || !isProductionTrackingAllowed()) return;
	if (!markSeen(`art-lightbox:${artworkId}`)) return;

	const supabase = await getTrackableClient();
	if (!supabase) return;

	try {
		await supabase.rpc('record_artwork_event', {
			p_artwork_id: artworkId,
			p_event: 'lightbox'
		});
	} catch {
		// Silent fail
	}
}

/** Records a gallery category filter click (once per category per session). */
export async function trackCategoryClick(categoryId: string): Promise<void> {
	if (!categoryId || !isProductionTrackingAllowed()) return;
	if (!markSeen(`cat:${categoryId}`)) return;

	const supabase = await getTrackableClient();
	if (!supabase) return;

	try {
		await supabase.rpc('record_category_click', {
			p_category_id: categoryId
		});
	} catch {
		// Silent fail
	}
}

/** Records an outbound Lab project card click (once per project per session). */
export async function trackLabClick(labItemId: string): Promise<void> {
	if (!labItemId || !isProductionTrackingAllowed()) return;
	if (!markSeen(`lab:${labItemId}`)) return;

	const supabase = await getTrackableClient();
	if (!supabase) return;

	try {
		await supabase.rpc('record_lab_click', {
			p_lab_item_id: labItemId
		});
	} catch {
		// Silent fail
	}
}
