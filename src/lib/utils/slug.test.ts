import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/supabase', () => ({
	getSupabase: vi.fn()
}));

import { getSupabase } from '$lib/supabase';
import { createUniqueSlug, slugify } from './slug';

describe('slugify', () => {
	it('lowercases, trims, and hyphenates words', () => {
		expect(slugify('  Golden Padauk Bloom  ')).toBe('golden-padauk-bloom');
	});

	it('strips punctuation and collapses repeated hyphens', () => {
		expect(slugify('Rainy Day — Bagan (2026)!')).toBe('rainy-day-bagan-2026');
	});

	it('falls back to a timestamped slug when no ASCII alphanumerics remain', () => {
		expect(slugify('ပိတောက်ပန်း')).toMatch(/^item-\d+$/);
		expect(slugify('   !!!   ')).toMatch(/^item-\d+$/);
	});
});

describe('createUniqueSlug', () => {
	function mockExistingSlugs(slugs: string[]) {
		vi.mocked(getSupabase).mockReturnValue({
			from: () => ({
				select: () => ({
					like: async () => ({
						data: slugs.map((slug) => ({ slug })),
						error: null
					})
				})
			})
		} as unknown as ReturnType<typeof getSupabase>);
	}

	it('returns the base slug when unused', async () => {
		mockExistingSlugs([]);
		await expect(createUniqueSlug('artworks', 'Sunset Sketch')).resolves.toBe('sunset-sketch');
	});

	it('appends the next available numeric suffix when collisions exist', async () => {
		mockExistingSlugs(['sunset-sketch', 'sunset-sketch-2', 'sunset-sketch-3']);
		await expect(createUniqueSlug('artworks', 'Sunset Sketch')).resolves.toBe('sunset-sketch-4');
	});

	it('throws when Supabase is not configured', async () => {
		vi.mocked(getSupabase).mockReturnValue(null);
		await expect(createUniqueSlug('artworks', 'Test')).rejects.toThrow('Supabase is not configured');
	});
});
