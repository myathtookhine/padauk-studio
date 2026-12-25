import type * as ThreeTypes from 'three';
import type { HallSlotMeta } from './types';

type THREEModule = typeof ThreeTypes;

export interface HallLightingConfig {
	R: number;
	RIN: number;
	PY: number;
	trackRailY: number;
	outerAngles: number[];
	innerAngles: number[];
}

export interface HallLightingController {
	update: (cameraTh: number, focusedSlot: HallSlotMeta | null) => void;
}

function angularDistance(a: number, b: number): number {
	const twoPi = Math.PI * 2;
	let d = (a - b) % twoPi;
	if (d > Math.PI) d -= twoPi;
	if (d < -Math.PI) d += twoPi;
	return Math.abs(d);
}

function findNearestIndices(angles: number[], targetAngle: number, count: number): number[] {
	const scored = angles.map((a, idx) => ({ idx, dist: angularDistance(a, targetAngle) }));
	scored.sort((a, b) => a.dist - b.dist);
	return scored.slice(0, count).map((s) => s.idx);
}

/**
 * Realistic museum lighting system for the circular Gallery Hall:
 * - Warm hemisphere + soft ambient fill so distant corridor walls remain rich and readable
 * - 4 real 3000K track SpotLights mounted at the exact physical overhead track-can positions
 *   nearest the viewer (3 outer wall + 1 inner wall), locking onto the zoomed painting on focus
 * - 2 subtle corridor midline PointLights for natural floor sheen and bench illumination
 */
export function createHallLighting(
	THREE: THREEModule,
	scene: ThreeTypes.Scene,
	cfg: HallLightingConfig,
	track: <T extends { dispose: () => void }>(res: T) => T
): HallLightingController {
	const { R, RIN, PY, trackRailY, outerAngles, innerAngles } = cfg;
	const outerTrackR = R - 1.48;
	const innerTrackR = RIN + 1.48;
	const corridorR = (R + RIN) / 2;
	const lampY = trackRailY - 0.14;

	// 1. Global museum bounce light (warm ceiling bounce, dark concrete floor bounce)
	const hemiLight = track(new THREE.HemisphereLight('#fff4e4', '#1d1a17', 0.72));
	hemiLight.position.set(0, trackRailY, 0);
	scene.add(hemiLight);

	const ambientLight = track(new THREE.AmbientLight('#f2e8da', 0.42));
	scene.add(ambientLight);

	// 2. Real 3000K track spotlights (3 outer + 1 inner) that track the nearest physical fixtures
	const makeTrackSpot = () => {
		const spot = track(
			new THREE.SpotLight('#ffead0', 18, 15, Math.PI / 4.1, 0.78, 1.45)
		);
		scene.add(spot);
		scene.add(spot.target);
		return spot;
	};

	const outerSpots = [makeTrackSpot(), makeTrackSpot(), makeTrackSpot()];
	const innerSpot = makeTrackSpot();

	// 3. Soft warm corridor midline fill lights (ahead & behind viewer for concrete floor specular)
	const fillAhead = track(new THREE.PointLight('#ffe4c0', 3.4, 15, 1.55));
	const fillBehind = track(new THREE.PointLight('#ffdcb0', 2.2, 13, 1.6));
	scene.add(fillAhead);
	scene.add(fillBehind);

	const placeOuterSpot = (spot: ThreeTypes.SpotLight, angle: number, intensity: number) => {
		spot.position.set(outerTrackR * Math.cos(angle), lampY, outerTrackR * Math.sin(angle));
		spot.target.position.set((R - 0.04) * Math.cos(angle), PY, (R - 0.04) * Math.sin(angle));
		spot.target.updateMatrixWorld();
		spot.intensity = intensity;
	};

	const placeInnerSpot = (spot: ThreeTypes.SpotLight, angle: number, intensity: number) => {
		spot.position.set(innerTrackR * Math.cos(angle), lampY, innerTrackR * Math.sin(angle));
		spot.target.position.set((RIN + 0.04) * Math.cos(angle), PY, (RIN + 0.04) * Math.sin(angle));
		spot.target.updateMatrixWorld();
		spot.intensity = intensity;
	};

	const update = (cameraTh: number, focusedSlot: HallSlotMeta | null) => {
		// Look slightly ahead of camera along the corridor walk direction when walking
		const lookCenterTh = focusedSlot ? focusedSlot.angle : cameraTh - 0.16;

		if (focusedSlot && focusedSlot.wall === 'outer') {
			// Primary hero spotlight locks directly onto the focused outer painting
			placeOuterSpot(outerSpots[0], focusedSlot.angle, 24);
			const nearbyOuter = findNearestIndices(outerAngles, focusedSlot.angle, 3).filter(
				(idx) => angularDistance(outerAngles[idx], focusedSlot.angle) > 0.01
			);
			placeOuterSpot(
				outerSpots[1],
				outerAngles[nearbyOuter[0] ?? 0],
				15
			);
			placeOuterSpot(
				outerSpots[2],
				outerAngles[nearbyOuter[1] ?? nearbyOuter[0] ?? 0],
				15
			);
			const nearInner = findNearestIndices(innerAngles, focusedSlot.angle, 1)[0] ?? 0;
			placeInnerSpot(innerSpot, innerAngles[nearInner], 14);
		} else if (focusedSlot && focusedSlot.wall === 'inner') {
			// Hero spotlight locks onto focused inner painting
			placeInnerSpot(innerSpot, focusedSlot.angle, 24);
			const nearbyOuter = findNearestIndices(outerAngles, focusedSlot.angle, 3);
			for (let i = 0; i < outerSpots.length; i++) {
				placeOuterSpot(outerSpots[i], outerAngles[nearbyOuter[i] ?? 0], 14);
			}
		} else {
			// Walking mode: light the 3 nearest outer paintings and 1 nearest inner painting in view
			const nearbyOuter = findNearestIndices(outerAngles, lookCenterTh, 3);
			for (let i = 0; i < outerSpots.length; i++) {
				const angle = outerAngles[nearbyOuter[i] ?? 0];
				placeOuterSpot(outerSpots[i], angle, i === 0 ? 20 : 16);
			}
			const nearInner = findNearestIndices(innerAngles, lookCenterTh, 1)[0] ?? 0;
			placeInnerSpot(innerSpot, innerAngles[nearInner], 16);
		}

		// Move corridor midline fills gently with the visitor
		const aheadTh = cameraTh - 0.14;
		const behindTh = cameraTh + 0.18;
		fillAhead.position.set(corridorR * Math.cos(aheadTh), 4.1, corridorR * Math.sin(aheadTh));
		fillBehind.position.set(corridorR * Math.cos(behindTh), 4.1, corridorR * Math.sin(behindTh));
	};

	return { update };
}
