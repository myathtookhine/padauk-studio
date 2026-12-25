import type * as ThreeTypes from 'three';
import type { HallPath } from './path';
import type { HallCameraPose, HallSlotMeta } from './types';

export interface HallCameraGeometry {
	path: HallPath;
	PY: number;
}

export function getHallWalkPose(
	u: number,
	path: HallPath,
	portraitSmall: boolean
): HallCameraPose {
	const hw = path.halfWidth;
	if (portraitSmall) {
		// Center-weighted stance angled smoothly into the sweeping curved corridor
		return { u, offset: hw - 2.85, yaw: -0.22, y: 1.92, pitch: -0.06 };
	}
	return { u, offset: hw - 2.45, yaw: -0.24, y: 1.92, pitch: -0.1 };
}

export function getHallFocusPose(
	slot: HallSlotMeta,
	currentU: number,
	geom: HallCameraGeometry,
	portraitSmall: boolean,
	fovDeg: number,
	viewportWidth: number,
	viewportHeight: number
): HallCameraPose {
	const { path, PY } = geom;
	const hw = path.halfWidth;
	// Glide the shortest way around the closed loop
	const deltaU = path.shortestDeltaU(currentU, slot.u);
	const targetU = currentU + deltaU;

	const aspect = viewportWidth / Math.max(1, viewportHeight);

	let dist: number;
	if (portraitSmall) {
		const vRad = (fovDeg * Math.PI) / 180;
		const halfTanV = Math.tan(vRad / 2);
		const halfTanH = halfTanV * aspect;
		const distForW = slot.pw / 2 / (halfTanH * 0.82);
		const distForH = slot.ph / 2 / (halfTanV * 0.5);
		dist = Math.min(5.1, Math.max(2.75, distForW, distForH));
	} else {
		const widthPad = Math.max(0, (slot.pw - 1.55) * 0.85);
		dist = Math.min(5.1, 3.95 + widthPad);
	}

	if (slot.wall === 'outer') {
		return {
			u: targetU,
			offset: hw - dist,
			yaw: Math.PI / 2,
			y: portraitSmall ? PY - 0.26 : PY - 0.34,
			pitch: 0
		};
	}
	return {
		u: targetU,
		offset: -hw + dist,
		yaw: -Math.PI / 2,
		y: portraitSmall ? PY - 0.26 : PY - 0.34,
		pitch: 0
	};
}

/**
 * Applies a HallCameraPose onto the Three.js PerspectiveCamera.
 * When walking (yaw near 0), blends in a gentle look-ahead tangent along the spline so the
 * camera naturally anticipates the inward concave bend and opens smoothly back out.
 */
export function applyHallPoseToCamera(
	camera: ThreeTypes.PerspectiveCamera,
	p: HallCameraPose,
	path: HallPath
): void {
	const s = path.sampleAtU(p.u);
	const cx = s.x + s.nx * p.offset;
	const cz = s.z + s.nz * p.offset;
	camera.position.set(cx, p.y, cz);

	// Blend look-ahead tangent when walking; fade out cleanly as yaw turns perpendicular for painting focus
	const walkBlend = Math.max(0, 1 - Math.abs(p.yaw) / (Math.PI / 2));
	const lookAheadU = 2.6 / Math.max(20, path.totalLength);
	const ahead = path.sampleAtU(p.u + lookAheadU);

	let tx = s.tx + (ahead.tx - s.tx) * 0.42 * walkBlend;
	let tz = s.tz + (ahead.tz - s.tz) * 0.42 * walkBlend;
	const tLen = Math.hypot(tx, tz) || 1;
	tx /= tLen;
	tz /= tLen;
	const nx = -tz;
	const nz = tx;

	const dx = Math.cos(p.yaw) * tx + Math.sin(p.yaw) * nx;
	const dz = Math.cos(p.yaw) * tz + Math.sin(p.yaw) * nz;
	camera.lookAt(cx + dx, p.y + p.pitch, cz + dz);
}
