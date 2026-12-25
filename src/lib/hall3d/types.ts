import type * as ThreeTypes from 'three';
import type { Artwork } from '$types/studio';

export interface HallCameraPose {
	th: number;
	r: number;
	yaw: number;
	y: number;
	pitch: number;
}

export interface HallSlotMeta {
	artwork: Artwork;
	wall: 'outer' | 'inner';
	angle: number;
	pw: number;
	ph: number;
	mesh: ThreeTypes.Mesh;
	resizeToDimensions: (imgW: number, imgH: number) => void;
}
