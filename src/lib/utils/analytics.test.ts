import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/environment', () => ({ browser: false, dev: false }));
vi.mock('$lib/supabase', () => ({ getSupabase: vi.fn(() => null) }));
vi.mock('$lib/i18n/index.svelte', () => ({ i18n: { locale: 'en' } }));

import { classifyPublicRoute, normalizeReferrerUrl } from './analytics';

describe('classifyPublicRoute', () => {
	it('classifies public studio routes', () => {
		expect(classifyPublicRoute('/')).toBe('gallery');
		expect(classifyPublicRoute('')).toBe('gallery');
		expect(classifyPublicRoute('/lab')).toBe('lab');
		expect(classifyPublicRoute('/about')).toBe('about');
		expect(classifyPublicRoute('/artworks/golden-padauk')).toBe('artwork');
	});

	it('returns null for admin, incomplete, or unknown routes', () => {
		expect(classifyPublicRoute('/admin')).toBeNull();
		expect(classifyPublicRoute('/admin/artworks')).toBeNull();
		expect(classifyPublicRoute('/artworks/')).toBeNull();
		expect(classifyPublicRoute('/unknown')).toBeNull();
	});
});

describe('normalizeReferrerUrl', () => {
	it('returns Direct for empty, invalid, or same-host referrers', () => {
		expect(normalizeReferrerUrl('')).toBe('Direct');
		expect(normalizeReferrerUrl('not-a-url')).toBe('Direct');
		expect(normalizeReferrerUrl('https://padauk.studio/about', 'padauk.studio')).toBe('Direct');
		expect(normalizeReferrerUrl('https://PADAUK.STUDIO/', 'padauk.studio')).toBe('Direct');
	});

	it('strips www and collapses social media subdomains', () => {
		expect(normalizeReferrerUrl('https://www.google.com/search?q=padauk')).toBe('google.com');
		expect(normalizeReferrerUrl('https://l.facebook.com/l.php?u=test')).toBe('facebook.com');
		expect(normalizeReferrerUrl('https://m.facebook.com/')).toBe('facebook.com');
		expect(normalizeReferrerUrl('https://l.instagram.com/')).toBe('instagram.com');
		expect(normalizeReferrerUrl('https://youtu.be/abc')).toBe('youtube.com');
		expect(normalizeReferrerUrl('https://t.co/xyz')).toBe('x.com');
		expect(normalizeReferrerUrl('https://vm.tiktok.com/abc')).toBe('tiktok.com');
		expect(normalizeReferrerUrl('https://lnkd.in/abc')).toBe('linkedin.com');
	});

	it('caps referrer length to 80 characters', () => {
		const longHost = `${'a'.repeat(90)}.example.com`;
		expect(normalizeReferrerUrl(`https://${longHost}/page`).length).toBe(80);
	});
});
