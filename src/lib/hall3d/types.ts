import type * as ThreeTypes from 'three';
import type { Artwork } from '$types/studio';

export interface HallSlotMeta {
	artwork: Artwork;
	wall: 'outer' | 'inner';
	/** Normalized arc-length position along the closed hall loop in [0, 1). */
	u: number;
	pw: number;
	ph: number;
	mesh: ThreeTypes.Mesh;
	resizeToDimensions: (imgW: number, imgH: number) => void;
}

export interface HallCameraPose {
	/** Normalized arc-length position along the closed hall loop (unwrapped for smooth gliding). */
	u: number;
	/** Lateral offset from corridor centerline (+ = toward outer wall, - = toward inner wall). */
	offset: number;
	/** Look yaw relative to forward tangent (+PI/2 = facing outer wall, -PI/2 = facing inner wall). */
	yaw: number;
	y: number;
	pitch: number;
}
