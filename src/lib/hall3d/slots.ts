import type * as ThreeTypes from 'three';
import { fitPaintingSize } from '$lib/studio3d/sizing';
import type { Artwork } from '$types/studio';
import type { HallSlotMeta } from './types';

type THREEModule = typeof ThreeTypes;

const HALL_MAX_W = 1.76;
const HALL_MAX_H = 1.76;

export function computeHallFrameSize(artwork: Artwork, overrideW?: number, overrideH?: number) {
	const img = artwork.images?.[0];
	const w = overrideW ?? img?.width;
	const h = overrideH ?? img?.height;
	return fitPaintingSize(w, h, HALL_MAX_W, HALL_MAX_H, 0.72);
}

export function createCurvedGlowGeo(
	THREE: THREEModule,
	pw: number,
	ph: number,
	wallRadius: number,
	sign: 1 | -1,
	track: <T extends { dispose: () => void }>(res: T) => T
): ThreeTypes.PlaneGeometry {
	const geo = track(new THREE.PlaneGeometry(pw * 1.75, ph * 1.6, 32, 1));
	const pos = geo.attributes.position;
	for (let i = 0; i < pos.count; i++) {
		const x = pos.getX(i);
		const clampedX = Math.min(Math.abs(x), wallRadius - 0.1);
		const zBend = sign * (wallRadius - Math.sqrt(wallRadius * wallRadius - clampedX * clampedX));
		pos.setZ(i, zBend);
	}
	pos.needsUpdate = true;
	return geo;
}

export interface HallSlotMaterials {
	glowMat: ThreeTypes.MeshBasicMaterial;
	shadowMat: ThreeTypes.MeshBasicMaterial;
	frameMat: ThreeTypes.MeshStandardMaterial;
	frameTopCatchMat: ThreeTypes.MeshStandardMaterial;
	innerMatteMat: ThreeTypes.MeshStandardMaterial;
	placeholderMat: ThreeTypes.MeshStandardMaterial;
	hitPadMat: ThreeTypes.MeshBasicMaterial;
}

export interface MountHallSlotParams {
	THREE: THREEModule;
	scene: ThreeTypes.Scene;
	artwork: Artwork;
	wall: 'outer' | 'inner';
	angle: number;
	R: number;
	RIN: number;
	PY: number;
	materials: HallSlotMaterials;
	artMaterials: Map<string, ThreeTypes.MeshStandardMaterial>;
	labelMaterialMap: Map<string, ThreeTypes.MeshBasicMaterial>;
	loadedImageDims: Map<string, { w: number; h: number }>;
	slots: HallSlotMeta[];
	raycastTargets: ThreeTypes.Mesh[];
	track: <T extends { dispose: () => void }>(res: T) => T;
}

export function mountHallSlot(params: MountHallSlotParams): void {
	const {
		THREE,
		scene,
		artwork,
		wall,
		angle,
		R,
		RIN,
		PY,
		materials,
		artMaterials,
		labelMaterialMap,
		loadedImageDims,
		slots,
		raycastTargets,
		track
	} = params;

	const knownDims = loadedImageDims.get(artwork.id);
	const initSize = computeHallFrameSize(artwork, knownDims?.w, knownDims?.h);
	let pw = initSize.pw;
	let ph = initSize.ph;
	const group = new THREE.Group();
	const radius = wall === 'outer' ? R - 0.02 : RIN + 0.02;
	const wallSign: 1 | -1 = wall === 'outer' ? 1 : -1;
	const px = radius * Math.cos(angle);
	const pz = radius * Math.sin(angle);
	group.position.set(px, 0, pz);

	if (wall === 'outer') {
		group.lookAt(0, 0, 0);
	} else {
		group.lookAt(px * 2, 0, pz * 2);
	}

	// 1. Curved 3000K warm-white museum track-light wall wash
	const glowGeo = createCurvedGlowGeo(THREE, pw, ph, radius, wallSign, track);
	const glowMesh = new THREE.Mesh(glowGeo, materials.glowMat);
	glowMesh.position.set(0, PY + 0.3 * ph, 0.005);
	group.add(glowMesh);

	// 2. Soft gallery wall drop shadow
	const shadowGeo = track(new THREE.PlaneGeometry(pw * 1.24, ph * 1.18));
	const shadowMesh = new THREE.Mesh(shadowGeo, materials.shadowMat);
	shadowMesh.position.set(0.03, PY - 0.06, 0.01);
	group.add(shadowMesh);

	// 3. Sleek Matte Black museum frame + top bevel catch-light + shadow-gap recess
	const frameW = pw + 0.088;
	const frameH = ph + 0.088;
	const frameGeo = track(new THREE.BoxGeometry(frameW, frameH, 0.064));
	const frameMesh = new THREE.Mesh(frameGeo, materials.frameMat);
	frameMesh.position.set(0, PY, 0.044);
	group.add(frameMesh);

	const topBevelGeo = track(new THREE.BoxGeometry(frameW, 0.01, 0.066));
	const topBevelMesh = new THREE.Mesh(topBevelGeo, materials.frameTopCatchMat);
	topBevelMesh.position.set(0, PY + frameH / 2 - 0.005, 0.045);
	group.add(topBevelMesh);

	const matteGeo = track(new THREE.BoxGeometry(pw + 0.026, ph + 0.026, 0.07));
	const matteMesh = new THREE.Mesh(matteGeo, materials.innerMatteMat);
	matteMesh.position.set(0, PY, 0.045);
	group.add(matteMesh);

	// 4. Artwork plane (with uv1 for recessed-frame ambient occlusion overlay)
	const printGeo = track(new THREE.PlaneGeometry(pw, ph));
	printGeo.setAttribute('uv1', printGeo.attributes.uv);
	const printMat = artMaterials.get(artwork.id) ?? materials.placeholderMat;
	const printMesh = new THREE.Mesh(printGeo, printMat);
	printMesh.position.set(0, PY, 0.082);
	group.add(printMesh);

	// 5. Wall label aligned with painting's left edge
	const labelW = 0.96;
	const labelH = (labelW * 268) / 640;
	const labelGeo = track(new THREE.PlaneGeometry(labelW, labelH));
	const labelMat = labelMaterialMap.get(artwork.id);
	let labelMesh: ThreeTypes.Mesh | null = null;
	if (labelMat) {
		labelMesh = new THREE.Mesh(labelGeo, labelMat);
		labelMesh.position.set(-pw / 2 + labelW / 2, PY - ph / 2 - 0.34, 0.022);
		group.add(labelMesh);
	}

	// 6. Forgiving invisible tap hitbox extending around frame for easier mobile tapping
	const hitPadGeo = track(
		new THREE.PlaneGeometry(Math.max(initSize.hitW, pw + 0.34), Math.max(initSize.hitH, ph + 0.34))
	);
	const hitPadMesh = new THREE.Mesh(hitPadGeo, materials.hitPadMat);
	hitPadMesh.position.set(0, PY, 0.084);
	group.add(hitPadMesh);

	scene.add(group);

	const slot: HallSlotMeta = {
		artwork,
		wall,
		angle,
		pw,
		ph,
		mesh: printMesh,
		resizeToDimensions(imgW: number, imgH: number) {
			const next = computeHallFrameSize(artwork, imgW, imgH);
			pw = next.pw;
			ph = next.ph;
			slot.pw = pw;
			slot.ph = ph;

			const nextFrameW = pw + 0.088;
			const nextFrameH = ph + 0.088;

			glowMesh.geometry.dispose();
			glowMesh.geometry = createCurvedGlowGeo(THREE, pw, ph, radius, wallSign, track);
			glowMesh.position.set(0, PY + 0.3 * ph, 0.005);

			shadowMesh.geometry.dispose();
			shadowMesh.geometry = track(new THREE.PlaneGeometry(pw * 1.24, ph * 1.18));

			frameMesh.geometry.dispose();
			frameMesh.geometry = track(new THREE.BoxGeometry(nextFrameW, nextFrameH, 0.064));

			topBevelMesh.geometry.dispose();
			topBevelMesh.geometry = track(new THREE.BoxGeometry(nextFrameW, 0.01, 0.066));
			topBevelMesh.position.set(0, PY + nextFrameH / 2 - 0.005, 0.045);

			matteMesh.geometry.dispose();
			matteMesh.geometry = track(new THREE.BoxGeometry(pw + 0.026, ph + 0.026, 0.07));

			printMesh.geometry.dispose();
			const nextPrintGeo = track(new THREE.PlaneGeometry(pw, ph));
			nextPrintGeo.setAttribute('uv1', nextPrintGeo.attributes.uv);
			printMesh.geometry = nextPrintGeo;

			hitPadMesh.geometry.dispose();
			hitPadMesh.geometry = track(
				new THREE.PlaneGeometry(
					Math.max(next.hitW, pw + 0.34),
					Math.max(next.hitH, ph + 0.34)
				)
			);

			if (labelMesh) {
				labelMesh.position.set(-pw / 2 + labelW / 2, PY - ph / 2 - 0.34, 0.022);
			}
		}
	};
	printMesh.userData.slot = slot;
	hitPadMesh.userData.slot = slot;
	slots.push(slot);
	raycastTargets.push(printMesh, hitPadMesh);
	if (labelMesh) {
		labelMesh.userData.slot = slot;
		raycastTargets.push(labelMesh);
	}
}
