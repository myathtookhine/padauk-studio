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

/**
 * Always-on museum lighting system for the curved Gallery Hall:
 * - Warm overhead hemisphere + even 3000K ambient fill so every painting and wall
 *   along the entire corridor is fully and consistently lit at all times (never
 *   switching on/off as the visitor walks).
 * - Static evenly-spaced warm corridor PointLights around the loop for natural
 *   concrete floor sheen, frame bevel catchlights, and bench illumination.
 */
export function createHallLighting(
	THREE: THREEModule,
	scene: ThreeTypes.Scene,
	cfg: HallLightingConfig,
	track: <T extends { dispose: () => void }>(res: T) => T
): HallLightingController {
	const { path, trackRailY } = cfg;

	// 1. Always-on global museum lighting (warm 3000K ceiling bounce + even fill)
	const hemiLight = track(new THREE.HemisphereLight('#fff5e6', '#24201c', 1.35));
	hemiLight.position.set(0, trackRailY, 0);
	scene.add(hemiLight);

	const ambientLight = track(new THREE.AmbientLight('#f5ecde', 0.85));
	scene.add(ambientLight);

	// 2. Fixed warm gallery lights spaced evenly around the curved loop
	//    (static positions — lights stay on continuously rather than following the camera)
	const FIXED_LIGHT_COUNT = 6;
	for (let i = 0; i < FIXED_LIGHT_COUNT; i++) {
		const u = i / FIXED_LIGHT_COUNT;
		const pt = path.sampleAtU(u);
		const lamp = track(new THREE.PointLight('#ffebd0', 5.2, 24, 1.35));
		lamp.position.set(pt.x, trackRailY - 0.35, pt.z);
		scene.add(lamp);
	}

	const update = (_cameraU: number, _focusedSlot: HallSlotMeta | null) => {
		// All hallway lights are static and always on by default
	};

	return { update };
}
