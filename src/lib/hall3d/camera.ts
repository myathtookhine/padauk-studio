import type * as ThreeTypes from 'three';
import type { HallCameraPose, HallSlotMeta } from './types';

export interface HallCameraGeometry {
	R: number;
	RIN: number;
	PY: number;
}

export function getHallWalkPose(
	th: number,
	R: number,
	portraitSmall: boolean
): HallCameraPose {
	if (portraitSmall) {
		return { th, r: R - 2.3, yaw: -0.14, y: 1.94, pitch: -0.04 };
	}
	return { th, r: R - 2.4, yaw: -0.3, y: 1.92, pitch: -0.12 };
}

export function getHallFocusPose(
	slot: HallSlotMeta,
	currentTh: number,
	geom: HallCameraGeometry,
	portraitSmall: boolean,
	fovDeg: number,
	viewportWidth: number,
	viewportHeight: number
): HallCameraPose {
	const twoPi = Math.PI * 2;
	let targetTh = slot.angle;
	while (targetTh - currentTh > Math.PI) targetTh -= twoPi;
	while (targetTh - currentTh < -Math.PI) targetTh += twoPi;

	const aspect = viewportWidth / Math.max(1, viewportHeight);

	let dist: number;
	if (portraitSmall) {
		const vRad = (fovDeg * Math.PI) / 180;
		const halfTanV = Math.tan(vRad / 2);
		const halfTanH = halfTanV * aspect;
		const distForW = slot.pw / 2 / (halfTanH * 0.82);
		const distForH = slot.ph / 2 / (halfTanV * 0.5);
		dist = Math.min(5.2, Math.max(2.75, distForW, distForH));
	} else {
		const widthPad = Math.max(0, (slot.pw - 1.55) * 0.85);
		dist = Math.min(5.2, 3.95 + widthPad);
	}

	if (slot.wall === 'outer') {
		return {
			th: targetTh,
			r: geom.R - dist,
			yaw: Math.PI / 2,
			y: portraitSmall ? geom.PY - 0.26 : geom.PY - 0.34,
			pitch: 0
		};
	}
	return {
		th: targetTh,
		r: geom.RIN + dist,
		yaw: -Math.PI / 2,
		y: portraitSmall ? geom.PY - 0.26 : geom.PY - 0.34,
		pitch: 0
	};
}

export function applyHallPoseToCamera(
	camera: ThreeTypes.PerspectiveCamera,
	p: HallCameraPose
): void {
	const cx = p.r * Math.cos(p.th);
	const cz = p.r * Math.sin(p.th);
	camera.position.set(cx, p.y, cz);

	const tx = Math.sin(p.th);
	const tz = -Math.cos(p.th);
	const nx = Math.cos(p.th);
	const nz = Math.sin(p.th);

	const dx = Math.cos(p.yaw) * tx + Math.sin(p.yaw) * nx;
	const dz = Math.cos(p.yaw) * tz + Math.sin(p.yaw) * nz;
	camera.lookAt(cx + dx, p.y + p.pitch, cz + dz);
}
