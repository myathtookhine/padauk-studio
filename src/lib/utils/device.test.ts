import { describe, expect, it } from 'vitest';
import { detectClient } from './device';

describe('detectClient', () => {
	it('detects iPhone Safari', () => {
		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
			})
		).toEqual({ device: 'mobile', os: 'ios', browser: 'safari' });
	});

	it('detects iPadOS reporting as Macintosh via maxTouchPoints', () => {
		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
				maxTouchPoints: 5
			})
		).toEqual({ device: 'tablet', os: 'ipados', browser: 'safari' });
	});

	it('detects macOS desktop Chrome', () => {
		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
				maxTouchPoints: 0
			})
		).toEqual({ device: 'desktop', os: 'macos', browser: 'chrome' });
	});

	it('detects Windows Edge and Brave', () => {
		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0'
			})
		).toEqual({ device: 'desktop', os: 'windows', browser: 'edge' });

		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36',
				isBrave: true
			})
		).toEqual({ device: 'desktop', os: 'windows', browser: 'brave' });
	});

	it('distinguishes Android phone vs Android tablet', () => {
		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
			})
		).toEqual({ device: 'mobile', os: 'android', browser: 'chrome' });

		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (Linux; Android 14; SM-X910) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
			})
		).toEqual({ device: 'tablet', os: 'android', browser: 'chrome' });
	});

	it('detects Myanmar social in-app browsers', () => {
		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 [FBAN/FB4A;FBAV/450.0.0.0;]'
			})
		).toEqual({ device: 'mobile', os: 'android', browser: 'facebook' });

		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 [FBAN/MessengerForiOS;FBAV/450.0;]'
			})
		).toEqual({ device: 'mobile', os: 'ios', browser: 'messenger' });

		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 Instagram 320.0.0.0'
			})
		).toEqual({ device: 'mobile', os: 'android', browser: 'instagram' });

		expect(
			detectClient({
				userAgent:
					'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 BytedanceWebview/d8a21c6'
			})
		).toEqual({ device: 'mobile', os: 'android', browser: 'tiktok' });

		expect(
			detectClient({
				userAgent: 'Mozilla/5.0 (Linux; Android 13; Mobile) AppleWebKit/537.36 Viber/21.0'
			})
		).toEqual({ device: 'mobile', os: 'android', browser: 'viber' });
	});

	it('detects Smart TV and consoles', () => {
		expect(
			detectClient({
				userAgent: 'Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/108.0.5359.211 Safari/537.36'
			})
		).toEqual({ device: 'tv', os: 'linux', browser: 'chrome' });
	});

	it('falls back gracefully on unknown user agents', () => {
		expect(detectClient({ userAgent: '' })).toEqual({
			device: 'other',
			os: 'other',
			browser: 'other'
		});
	});
});
