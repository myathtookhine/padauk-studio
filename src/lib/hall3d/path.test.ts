import { describe, expect, it } from 'vitest';
import { createHallPath } from './path';

describe('createHallPath', () => {
	it('forms a closed loop with safe curvature radius and one inward concave bend', () => {
		const path = createHallPath(36);

		const start = path.sampleAtU(0);
		const end = path.sampleAtU(1);
		expect(Math.hypot(start.x - end.x, start.z - end.z)).toBeLessThan(0.01);

		// Starting point (u = 0) sits on the wide outer arc (convex, positive curvature)
		expect(start.curvature).toBeGreaterThan(0);

		// Halfway around (u = 0.5) sits in the inward concave bend (negative curvature)
		const alcove = path.sampleAtU(0.5);
		expect(alcove.curvature).toBeLessThan(0);

		// Minimum curvature radius stays well above corridor half-width (2.9m) so walls never pinch
		expect(path.minRadiusOfCurvature).toBeGreaterThan(path.halfWidth * 2.5);
	});

	it('gives wider hero spacing through the inward concave alcove than the wide outer arc', () => {
		const path = createHallPath(36);
		const us = path.generateSlotUs(36);
		expect(us).toHaveLength(36);

		const distBetween = (uA: number, uB: number) => {
			const a = path.sampleAtU(uA);
			const b = path.sampleAtU(uB);
			return Math.hypot(b.x - a.x, b.z - a.z);
		};

		// Spacing near u = 0 (wide outer arc) vs u = 0.5 (inward concave bend)
		const outerGap = distBetween(us[0], us[1]);
		const midIdx = Math.floor(us.length / 2);
		const alcoveGap = distBetween(us[midIdx - 1], us[midIdx]);

		expect(alcoveGap).toBeGreaterThan(outerGap * 1.2);
	});
});
