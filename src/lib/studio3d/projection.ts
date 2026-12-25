import type * as ThreeTypes from 'three';
import type { FlyerRect } from '$lib/stores/artworkTransition.svelte';

type THREEModule = typeof ThreeTypes;

/**
 * Projects a 3D painting plane's 4 corners into a 2D viewport FlyerRect
 * for seamless transitions between 3D rooms and the artwork detail page.
 */
export function projectPaintingToRect(
	THREE: THREEModule,
	mesh: ThreeTypes.Mesh,
	pw: number,
	ph: number,
	camera: ThreeTypes.Camera,
	canvasEl: HTMLCanvasElement
): FlyerRect | null {
	const canvasRect = canvasEl.getBoundingClientRect();
	if (canvasRect.width < 10 || canvasRect.height < 10) return null;

	camera.updateMatrixWorld(true);
	mesh.updateMatrixWorld(true);
	const hw = pw / 2;
	const hh = ph / 2;
	const corners = [
		new THREE.Vector3(-hw, -hh, 0),
		new THREE.Vector3(hw, -hh, 0),
		new THREE.Vector3(hw, hh, 0),
		new THREE.Vector3(-hw, hh, 0)
	];

	let minX = Infinity;
	let maxX = -Infinity;
	let minY = Infinity;
	let maxY = -Infinity;

	for (const c of corners) {
		c.applyMatrix4(mesh.matrixWorld);
		c.project(camera);
		const sx = canvasRect.left + ((c.x + 1) / 2) * canvasRect.width;
		const sy = canvasRect.top + ((1 - c.y) / 2) * canvasRect.height;
		minX = Math.min(minX, sx);
		maxX = Math.max(maxX, sx);
		minY = Math.min(minY, sy);
		maxY = Math.max(maxY, sy);
	}

	const w = maxX - minX;
	const h = maxY - minY;
	if (!Number.isFinite(w) || !Number.isFinite(h) || w < 12 || h < 12) return null;
	return { left: minX, top: minY, width: w, height: h };
}
