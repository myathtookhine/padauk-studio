/**
 * Lightweight, dependency-free device / OS / browser detection for analytics.
 * Returns coarse, privacy-friendly categories only (no versions, no models).
 * Keys must stay in sync with the CHECK constraints in
 * supabase/migrations/20261224000003_unique_visitors.sql.
 */

export type DeviceType = 'mobile' | 'tablet' | 'desktop' | 'tv' | 'other';
export type OsType =
	| 'ios'
	| 'ipados'
	| 'android'
	| 'harmonyos'
	| 'windows'
	| 'macos'
	| 'linux'
	| 'chromeos'
	| 'other';
export type BrowserType =
	| 'chrome'
	| 'safari'
	| 'firefox'
	| 'edge'
	| 'samsung'
	| 'opera'
	| 'uc'
	| 'brave'
	| 'facebook'
	| 'messenger'
	| 'instagram'
	| 'tiktok'
	| 'telegram'
	| 'viber'
	| 'line'
	| 'other';

export interface ClientInfo {
	device: DeviceType;
	os: OsType;
	browser: BrowserType;
}

export interface DetectInput {
	userAgent: string;
	/** navigator.maxTouchPoints (used to spot iPadOS reporting as Macintosh) */
	maxTouchPoints?: number;
	/** navigator.userAgentData?.mobile (Chromium only) */
	uaDataMobile?: boolean;
	/** navigator.userAgentData?.platform (Chromium only) */
	uaDataPlatform?: string;
	/** true when navigator.brave exists */
	isBrave?: boolean;
}

const TV_PATTERN =
	/smart-?tv|googletv|android tv|\btv\b.*build|hbbtv|netcast|web0s|webos.*tv|tizen.*tv|bravia|aft[a-z]{1,3}\b|crkey|roku|appletv|playstation|xbox|nintendo/i;

export function detectOs(input: DetectInput): OsType {
	const ua = input.userAgent;
	const platform = (input.uaDataPlatform ?? '').toLowerCase();

	if (/harmonyos|openharmony/i.test(ua)) return 'harmonyos';
	if (/ipad/i.test(ua)) return 'ipados';
	// iPadOS 13+ desktop-mode Safari reports "Macintosh" but has a touch screen
	if (/macintosh/i.test(ua) && (input.maxTouchPoints ?? 0) > 1) return 'ipados';
	if (/iphone|ipod/i.test(ua)) return 'ios';
	if (/android/i.test(ua) || platform === 'android') return 'android';
	if (/cros/i.test(ua) || platform === 'chrome os' || platform === 'chromeos') return 'chromeos';
	if (/windows/i.test(ua) || platform === 'windows') return 'windows';
	if (/macintosh|mac os x/i.test(ua) || platform === 'macos') return 'macos';
	if (/linux|x11/i.test(ua) || platform === 'linux') return 'linux';
	return 'other';
}

export function detectDevice(input: DetectInput, os: OsType = detectOs(input)): DeviceType {
	const ua = input.userAgent;

	if (TV_PATTERN.test(ua)) return 'tv';
	if (os === 'ipados') return 'tablet';
	if (os === 'ios') return 'mobile';

	if (os === 'android' || os === 'harmonyos') {
		if (typeof input.uaDataMobile === 'boolean') {
			return input.uaDataMobile ? 'mobile' : 'tablet';
		}
		// Android phones include "Mobile" in the UA; tablets omit it
		return /mobile/i.test(ua) ? 'mobile' : 'tablet';
	}

	if (/tablet|kindle|silk|playbook/i.test(ua)) return 'tablet';
	if (/mobi|phone|blackberry|opera mini|iemobile/i.test(ua)) return 'mobile';
	if (typeof input.uaDataMobile === 'boolean' && input.uaDataMobile) return 'mobile';

	if (os === 'windows' || os === 'macos' || os === 'linux' || os === 'chromeos') return 'desktop';
	return 'other';
}

export function detectBrowser(input: DetectInput): BrowserType {
	const ua = input.userAgent;

	// In-app browsers first (very common for Myanmar social traffic)
	if (/messenger|orca-android/i.test(ua)) return 'messenger';
	if (/fban|fbav|fb_iab|fbios|fb4a/i.test(ua)) return 'facebook';
	if (/instagram/i.test(ua)) return 'instagram';
	if (/musical_ly|bytedancewebview|tiktok|trill/i.test(ua)) return 'tiktok';
	if (/telegram/i.test(ua)) return 'telegram';
	if (/viber/i.test(ua)) return 'viber';
	if (/\bline\//i.test(ua)) return 'line';

	if (/samsungbrowser/i.test(ua)) return 'samsung';
	if (/ucbrowser|ucweb/i.test(ua)) return 'uc';
	if (/opr\/|opera|opios|opt\//i.test(ua)) return 'opera';
	if (/edg(e|a|ios)?\//i.test(ua)) return 'edge';
	if (/firefox|fxios/i.test(ua)) return 'firefox';
	if (input.isBrave) return 'brave';
	if (/crios|chrome|chromium/i.test(ua)) return 'chrome';
	if (/safari/i.test(ua) && /version\//i.test(ua)) return 'safari';
	// iOS WKWebView without "Safari" token is still Apple WebKit
	if (/applewebkit/i.test(ua) && /iphone|ipad|ipod|macintosh/i.test(ua)) return 'safari';
	return 'other';
}

export function detectClient(input: DetectInput): ClientInfo {
	const os = detectOs(input);
	return {
		os,
		device: detectDevice(input, os),
		browser: detectBrowser(input)
	};
}

interface NavigatorUAData {
	mobile?: boolean;
	platform?: string;
}

/** Reads detection input from the live browser `navigator`. */
export function detectCurrentClient(): ClientInfo {
	if (typeof navigator === 'undefined') {
		return { device: 'other', os: 'other', browser: 'other' };
	}
	const nav = navigator as Navigator & { userAgentData?: NavigatorUAData; brave?: unknown };
	return detectClient({
		userAgent: nav.userAgent ?? '',
		maxTouchPoints: nav.maxTouchPoints ?? 0,
		uaDataMobile: nav.userAgentData?.mobile,
		uaDataPlatform: nav.userAgentData?.platform,
		isBrave: Boolean(nav.brave)
	});
}

export const DEVICE_LABELS: Record<DeviceType, string> = {
	mobile: 'Mobile',
	tablet: 'Tablet',
	desktop: 'Desktop',
	tv: 'TV / Console',
	other: 'Other'
};

export const OS_LABELS: Record<OsType, string> = {
	ios: 'iOS',
	ipados: 'iPadOS',
	android: 'Android',
	harmonyos: 'HarmonyOS',
	windows: 'Windows',
	macos: 'macOS',
	linux: 'Linux',
	chromeos: 'ChromeOS',
	other: 'Other'
};

export const BROWSER_LABELS: Record<BrowserType, string> = {
	chrome: 'Chrome',
	safari: 'Safari',
	firefox: 'Firefox',
	edge: 'Edge',
	samsung: 'Samsung Internet',
	opera: 'Opera',
	uc: 'UC Browser',
	brave: 'Brave',
	facebook: 'Facebook (in-app)',
	messenger: 'Messenger (in-app)',
	instagram: 'Instagram (in-app)',
	tiktok: 'TikTok (in-app)',
	telegram: 'Telegram (in-app)',
	viber: 'Viber (in-app)',
	line: 'LINE (in-app)',
	other: 'Other'
};
