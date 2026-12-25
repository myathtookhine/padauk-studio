import type * as ThreeTypes from 'three';
import type { HallPath } from './path';
import type { HallSlotMeta } from './types';

type THREEModule = typeof ThreeTypes;

export interface HallLightingConfig {
	path: HallPath;
	PY: number;
	trackRailY: number;
	outerUs: number[];
	innerUs: number[];
}

export interface HallLightingController {
	update: (cameraU: number, focusedSlot: HallSlotMeta | null) => void;
}

function findNearestIndices(path: HallPath, us: number[], targetU: number, count: number): number[] {
	const scored = us.map((u, idx) => ({ idx, dist: Math.abs(path.shortestDeltaU(targetU, u)) }));
	scored.sort((a, b) => a.dist - b.dist);
	return scored.slice(0, count).map((s) => s.idx);
}

/**
 * Realistic museum lighting system for the curved Gallery Hall:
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
	const { path, PY, trackRailY, outerUs, innerUs } = cfg;
	const hw = path.halfWidth;
	const outerTrackOffset = hw - 1.48;
	const innerTrackOffset = -hw + 1.48;
	const lampY = trackRailY - 0.14;

	// 1. Global museum bounce light (warm ceiling bounce, dark concrete floor bounce)
	const hemiLight = track(new THREE.HemisphereLight('#fff4e4', '#1d1a17', 0.72));
	hemiLight.position.set(0, trackRailY, 0);
	scene.add(hemiLight);

	const ambientLight = track(new THREE.AmbientLight('#f2e8da', 0.42));
	scene.add(ambientLight);

	// 2. Real 3000K track spotlights (3 outer + 1 inner) that track the nearest physical fixtures
	const makeTrackSpot = () => {
		const spot = track(new THREE.SpotLight('#ffead0', 18, 15, Math.PI / 4.1, 0.78, 1.45));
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

	const placeOuterSpot = (spot: ThreeTypes.SpotLight, u: number, intensity: number) => {
		const src = path.pointAtOffset(u, outerTrackOffset);
		const dst = path.pointAtOffset(u, hw - 0.04);
		spot.position.set(src.x, lampY, src.z);
		spot.target.position.set(dst.x, PY, dst.z);
		spot.target.updateMatrixWorld();
		spot.intensity = intensity;
	};

	const placeInnerSpot = (spot: ThreeTypes.SpotLight, u: number, intensity: number) => {
		const src = path.pointAtOffset(u, innerTrackOffset);
		const dst = path.pointAtOffset(u, -hw + 0.04);
		spot.position.set(src.x, lampY, src.z);
		spot.target.position.set(dst.x, PY, dst.z);
		spot.target.updateMatrixWorld();
		spot.intensity = intensity;
	};

	const update = (cameraU: number, focusedSlot: HallSlotMeta | null) => {
		// Look slightly ahead of camera along the corridor walk direction when walking
		const aheadDelta = 3.2 / Math.max(20, path.totalLength);
		const lookCenterU = focusedSlot ? focusedSlot.u : cameraU + aheadDelta;

		if (focusedSlot && focusedSlot.wall === 'outer') {
			placeOuterSpot(outerSpots[0], focusedSlot.u, 24);
			const nearbyOuter = findNearestIndices(path, outerUs, focusedSlot.u, 3).filter(
				(idx) => Math.abs(path.shortestDeltaU(outerUs[idx], focusedSlot.u)) > 0.002
			);
			placeOuterSpot(outerSpots[1], outerUs[nearbyOuter[0] ?? 0], 15);
			placeOuterSpot(outerSpots[2], outerUs[nearbyOuter[1] ?? nearbyOuter[0] ?? 0], 15);
			const nearInner = findNearestIndices(path, innerUs, focusedSlot.u, 1)[0] ?? 0;
			placeInnerSpot(innerSpot, innerUs[nearInner], 14);
		} else if (focusedSlot && focusedSlot.wall === 'inner') {
			placeInnerSpot(innerSpot, focusedSlot.u, 24);
			const nearbyOuter = findNearestIndices(path, outerUs, focusedSlot.u, 3);
			for (let i = 0; i < outerSpots.length; i++) {
				placeOuterSpot(outerSpots[i], outerUs[nearbyOuter[i] ?? 0], 14);
			}
		} else {
			const nearbyOuter = findNearestIndices(path, outerUs, lookCenterU, 3);
			for (let i = 0; i < outerSpots.length; i++) {
				placeOuterSpot(outerSpots[i], outerUs[nearbyOuter[i] ?? 0], i === 0 ? 20 : 16);
			}
			const nearInner = findNearestIndices(path, innerUs, lookCenterU, 1)[0] ?? 0;
			placeInnerSpot(innerSpot, innerUs[nearInner], 16);
		}

		// Move corridor midline fills gently with the visitor
		const aheadPt = path.sampleAtU(cameraU + aheadDelta);
		const behindPt = path.sampleAtU(cameraU - aheadDelta * 1.1);
		fillAhead.position.set(aheadPt.x, 4.1, aheadPt.z);
		fillBehind.position.set(behindPt.x, 4.1, behindPt.z);
	};

	return { update };
}
