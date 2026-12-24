import { describe, expect, it } from 'vitest';
import {
	getStudioAnchors,
	MAX_STUDIO_ARTWORKS,
	selectStudioArtworks
} from './placements';
import type { Artwork } from '$types/studio';

function makeArtwork(index: number): Artwork {
	return {
		id: `art-${index + 1}`,
		slug: `artwork-${index + 1}`,
		category_id: null,
		title_en: `Artwork ${index + 1}`,
		title_my: '',
		description_en: '',
		description_my: '',
		medium_en: '',
		medium_my: '',
		dimensions: '',
		year: 2026,
		images: [{ url: `https://example.com/art-${index + 1}.webp`, width: 1000, height: 1200 }],
		featured: false,
		status: 'published',
		sort_order: index
	};
}

describe('Studio artwork placements', () => {
	it('has 18 unique anchor positions with no overlapping coordinates', () => {
		const anchors = getStudioAnchors();
		expect(anchors).toHaveLength(18);
		expect(MAX_STUDIO_ARTWORKS).toBe(18);

		const keys = new Set(anchors.map((a) => `${a.x.toFixed(2)},${a.y.toFixed(2)},${a.z.toFixed(2)}`));
		expect(keys.size).toBe(anchors.length);

		for (let i = 0; i < anchors.length; i++) {
			for (let j = i + 1; j < anchors.length; j++) {
				const a = anchors[i];
				const b = anchors[j];
				const dist = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
				expect(dist).toBeGreaterThan(0.6);
			}
		}
	});

	it('places at most 18 artworks for 5, 18, 25 and 40 inputs in existing order', () => {
		for (const count of [5, 18, 25, 40]) {
			const input = Array.from({ length: count }, (_, i) => makeArtwork(i));
			const placed = selectStudioArtworks(input);
			expect(placed).toHaveLength(Math.min(count, 18));
			expect(placed.map((a) => a.id)).toEqual(input.slice(0, Math.min(count, 18)).map((a) => a.id));
		}
	});

	it('pins a returning artwork outside the first 18 into the last slot', () => {
		const input = Array.from({ length: 25 }, (_, i) => makeArtwork(i));
		const placed = selectStudioArtworks(input, 'art-22');
		expect(placed).toHaveLength(18);
		expect(placed[17].id).toBe('art-22');
		expect(placed.slice(0, 17).map((a) => a.id)).toEqual(input.slice(0, 17).map((a) => a.id));
	});

	it('keeps original order when returning artwork is already within the first 18', () => {
		const input = Array.from({ length: 25 }, (_, i) => makeArtwork(i));
		const placed = selectStudioArtworks(input, 'art-5');
		expect(placed).toHaveLength(18);
		expect(placed.map((a) => a.id)).toEqual(input.slice(0, 18).map((a) => a.id));
	});
});
