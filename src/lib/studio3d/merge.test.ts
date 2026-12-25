import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { mergeStaticMeshes } from './merge';

describe('mergeStaticMeshes', () => {
	it('merges static meshes sharing a material while preserving protected meshes', () => {
		const root = new THREE.Group();
		const sharedMat = new THREE.MeshStandardMaterial({ color: 0x886644 });
		const protectedMat = new THREE.MeshStandardMaterial({ color: 0xff0000 });

		for (let i = 0; i < 20; i++) {
			const m = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), sharedMat);
			m.position.set(i, 0, 0);
			root.add(m);
		}

		const animatedGroup = new THREE.Group();
		const animatedMesh = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), sharedMat);
		animatedGroup.add(animatedMesh);
		root.add(animatedGroup);

		const soloMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), protectedMat);
		root.add(soloMesh);

		const { mergedCount, drawCallsSaved } = mergeStaticMeshes(THREE, root, [animatedGroup]);
		expect(mergedCount).toBe(1);
		expect(drawCallsSaved).toBe(19);

		let meshCount = 0;
		root.traverse((obj) => {
			if ((obj as THREE.Mesh).isMesh) meshCount += 1;
		});
		// 1 merged mesh + 1 protected animated mesh + 1 solo mesh = 3
		expect(meshCount).toBe(3);
	});
});
