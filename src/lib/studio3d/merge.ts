import type * as ThreeTypes from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

type THREEModule = typeof ThreeTypes;

function isProtected(obj: ThreeTypes.Object3D, keepSet: Set<ThreeTypes.Object3D>): boolean {
	let cur: ThreeTypes.Object3D | null = obj;
	while (cur) {
		if (keepSet.has(cur)) return true;
		cur = cur.parent;
	}
	return false;
}

/**
 * Merges static single-material meshes inside `root` that share the same Material instance
 * into one combined Mesh per material, dramatically reducing WebGL draw calls while
 * preserving exact world transforms and visual appearance.
 *
 * Objects in `keepObjects` (and all of their descendants) are left untouched so animated
 * or raycast-targeted meshes continue working normally.
 */
export function mergeStaticMeshes(
	THREE: THREEModule,
	root: ThreeTypes.Group,
	keepObjects: Iterable<ThreeTypes.Object3D> = []
): { mergedCount: number; drawCallsSaved: number } {
	const keepSet = new Set<ThreeTypes.Object3D>(keepObjects);
	root.updateMatrixWorld(true);

	const invRootMatrix = new THREE.Matrix4().copy(root.matrixWorld).invert();
	const byMaterial = new Map<ThreeTypes.Material, ThreeTypes.Mesh[]>();

	root.traverse((obj) => {
		const mesh = obj as ThreeTypes.Mesh;
		if (!mesh.isMesh || !mesh.geometry) return;
		if (Array.isArray(mesh.material)) return;
		if (isProtected(mesh, keepSet)) return;

		const list = byMaterial.get(mesh.material);
		if (list) {
			list.push(mesh);
		} else {
			byMaterial.set(mesh.material, [mesh]);
		}
	});

	let mergedCount = 0;
	let drawCallsSaved = 0;
	const sourceGeosToDispose = new Set<ThreeTypes.BufferGeometry>();
	const relMatrix = new THREE.Matrix4();

	for (const [material, meshes] of byMaterial.entries()) {
		if (meshes.length < 2) continue;

		// Check whether all geometries have UVs so attributes match cleanly
		const allHaveUv = meshes.every((m) => Boolean(m.geometry.getAttribute('uv')));
		const allHaveNormal = meshes.every((m) => Boolean(m.geometry.getAttribute('normal')));

		const prepared: ThreeTypes.BufferGeometry[] = [];
		for (const mesh of meshes) {
			const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
			if (!allHaveUv && g.getAttribute('uv')) g.deleteAttribute('uv');
			if (!allHaveNormal && g.getAttribute('normal')) g.deleteAttribute('normal');
			// Keep only common standard attributes
			for (const attrName of Object.keys(g.attributes)) {
				if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
					g.deleteAttribute(attrName);
				}
			}
			relMatrix.multiplyMatrices(invRootMatrix, mesh.matrixWorld);
			g.applyMatrix4(relMatrix);
			prepared.push(g);
		}

		const merged = mergeGeometries(prepared, false);
		for (const g of prepared) g.dispose();
		if (!merged) continue;

		for (const mesh of meshes) {
			sourceGeosToDispose.add(mesh.geometry);
			mesh.parent?.remove(mesh);
		}

		const combinedMesh = new THREE.Mesh(merged, material);
		combinedMesh.name = `MergedStatic_${mergedCount}`;
		root.add(combinedMesh);

		mergedCount += 1;
		drawCallsSaved += meshes.length - 1;
	}

	// Safely dispose source geometries that are no longer referenced by any kept mesh
	const remainingGeos = new Set<ThreeTypes.BufferGeometry>();
	root.traverse((obj) => {
		const mesh = obj as ThreeTypes.Mesh;
		if (mesh.isMesh && mesh.geometry) remainingGeos.add(mesh.geometry);
	});
	for (const geo of sourceGeosToDispose) {
		if (!remainingGeos.has(geo)) {
			geo.dispose();
		}
	}

	return { mergedCount, drawCallsSaved };
}
