import { describe, expect, it } from 'vitest';
import { getArtworkCategoryIds, isUntitledArtwork } from './artwork';

describe('isUntitledArtwork', () => {
	it('treats empty or untitled titles as untitled', () => {
		expect(isUntitledArtwork({})).toBe(true);
		expect(isUntitledArtwork({ title_en: '  ', title_my: '' })).toBe(true);
		expect(isUntitledArtwork({ title_en: 'Untitled', title_my: '' })).toBe(true);
		expect(isUntitledArtwork({ title_en: 'untitled', title_my: 'အမည်မဲ့' })).toBe(true);
	});

	it('returns false when either language has a real title', () => {
		expect(isUntitledArtwork({ title_en: 'Padauk Rain', title_my: '' })).toBe(false);
		expect(isUntitledArtwork({ title_en: 'Untitled', title_my: 'ပိတောက်မိုး' })).toBe(false);
	});
});

describe('getArtworkCategoryIds', () => {
	it('returns deduplicated category_ids when present', () => {
		expect(
			getArtworkCategoryIds({ category_ids: ['a', 'b', 'a', ''], category_id: 'c' })
		).toEqual(['a', 'b']);
	});

	it('falls back to legacy category_id when category_ids is empty', () => {
		expect(getArtworkCategoryIds({ category_ids: [], category_id: 'legacy-1' })).toEqual([
			'legacy-1'
		]);
		expect(getArtworkCategoryIds({ category_id: null })).toEqual([]);
	});
});
