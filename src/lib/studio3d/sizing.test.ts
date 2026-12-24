import { describe, expect, it } from 'vitest';
import { fitPaintingSize, hasStoredImageDimensions } from './sizing';

describe('fitPaintingSize', () => {
	const testCases: Array<[string, number, number]> = [
		['3:1 panoramic', 3000, 1000],
		['2:1 wide', 2000, 1000],
		['1:1 square', 1000, 1000],
		['1:2 tall', 1000, 2000],
		['1:3 vertical strip', 1000, 3000]
	];

	it('preserves exact aspect ratios within 1% for Hall (1.76×1.76) and Studio (1.05×1.05)', () => {
		for (const maxDim of [1.76, 1.05, 0.64]) {
			for (const [, w, h] of testCases) {
				const trueRatio = w / h;
				const { pw, ph } = fitPaintingSize(w, h, maxDim, maxDim);
				expect(pw).toBeLessThanOrEqual(maxDim + 1e-9);
				expect(ph).toBeLessThanOrEqual(maxDim + 1e-9);
				const actualRatio = pw / ph;
				const relErr = Math.abs(actualRatio - trueRatio) / trueRatio;
				expect(relErr).toBeLessThan(0.01);
			}
		}
	});

	it('keeps a comfortable minimum tap target for very thin paintings without altering visual size', () => {
		const wide = fitPaintingSize(3000, 1000, 1.05, 1.05, 0.52);
		expect(wide.pw).toBeCloseTo(1.05, 5);
		expect(wide.ph).toBeCloseTo(0.35, 5);
		expect(wide.hitW).toBeCloseTo(1.05, 5);
		expect(wide.hitH).toBeGreaterThanOrEqual(0.52);

		const tall = fitPaintingSize(1000, 3000, 1.05, 1.05, 0.52);
		expect(tall.ph).toBeCloseTo(1.05, 5);
		expect(tall.pw).toBeCloseTo(0.35, 5);
		expect(tall.hitH).toBeCloseTo(1.05, 5);
		expect(tall.hitW).toBeGreaterThanOrEqual(0.52);
	});

	it('falls back to 4:5 when dimensions are missing or invalid', () => {
		expect(hasStoredImageDimensions(0, 100)).toBe(false);
		expect(hasStoredImageDimensions(undefined, undefined)).toBe(false);
		expect(hasStoredImageDimensions(1200, 800)).toBe(true);

		const fallback = fitPaintingSize(0, 0, 1.76, 1.76);
		expect(fallback.pw / fallback.ph).toBeCloseTo(0.8, 5);
	});
});
