import type * as ThreeTypes from 'three';
import {
	createPlasterBumpTexture,
	createPlasterWallTexture,
	createPolishedConcreteFloorTexture,
	createShadowTexture,
	createWoodBenchTexture
} from './textures';

type THREEModule = typeof ThreeTypes;

export interface HallRoomConfig {
	R: number;
	RIN: number;
	H: number;
	PY: number;
	OUTER_SLOTS: number;
	INNER_SLOTS: number;
	outerAngles: number[];
	innerAngles: number[];
	maxAniso: number;
}

export function buildHallRoom(
	THREE: THREEModule,
	scene: ThreeTypes.Scene,
	cfg: HallRoomConfig,
	track: <T extends { dispose: () => void }>(res: T) => T
): { innerWall: ThreeTypes.Mesh; trackRailY: number } {
	const { R, RIN, H, PY, OUTER_SLOTS, INNER_SLOTS, outerAngles, innerAngles, maxAniso } = cfg;

	// 1. Matte plaster / micro-cement curved walls (physically lit with subtle plaster bump)
	const outerWallTex = track(
		createPlasterWallTexture(
			THREE,
			[
				[0, '#18181b'],
				[0.14, '#2a2a2e'],
				[0.52, '#303035'],
				[0.84, '#26262a'],
				[1, '#161619']
			],
			18,
			maxAniso
		)
	);
	const outerWallBump = track(createPlasterBumpTexture(THREE, 18, maxAniso));
	const outerWallGeo = track(new THREE.CylinderGeometry(R, R, H, 160, 1, true));
	const outerWallMat = track(
		new THREE.MeshStandardMaterial({
			map: outerWallTex,
			bumpMap: outerWallBump,
			bumpScale: 0.012,
			roughness: 0.88,
			metalness: 0.02,
			side: THREE.BackSide
		})
	);
	const outerWall = new THREE.Mesh(outerWallGeo, outerWallMat);
	outerWall.position.y = H / 2;
	scene.add(outerWall);

	const innerWallTex = track(
		createPlasterWallTexture(
			THREE,
			[
				[0, '#19191c'],
				[0.16, '#2c2c30'],
				[0.58, '#323237'],
				[0.86, '#27272b'],
				[1, '#17171a']
			],
			12,
			maxAniso
		)
	);
	const innerWallBump = track(createPlasterBumpTexture(THREE, 12, maxAniso));
	const innerWallGeo = track(new THREE.CylinderGeometry(RIN, RIN, H, 120, 1, true));
	const innerWallMat = track(
		new THREE.MeshStandardMaterial({
			map: innerWallTex,
			bumpMap: innerWallBump,
			bumpScale: 0.012,
			roughness: 0.88,
			metalness: 0.02,
			side: THREE.FrontSide
		})
	);
	const innerWall = new THREE.Mesh(innerWallGeo, innerWallMat);
	innerWall.position.y = H / 2;
	innerWall.userData.blocking = true;
	scene.add(innerWall);

	// 2. Dark polished concrete floor with soft specular sheen for overhead track lights
	const floorTex = track(
		createPolishedConcreteFloorTexture(
			THREE,
			RIN / R,
			outerAngles,
			innerAngles,
			R,
			RIN,
			maxAniso
		)
	);
	const floorGeo = track(new THREE.CircleGeometry(R, 160));
	const floorMat = track(
		new THREE.MeshStandardMaterial({
			map: floorTex,
			roughness: 0.34,
			metalness: 0.08
		})
	);
	const floor = new THREE.Mesh(floorGeo, floorMat);
	floor.rotation.x = -Math.PI / 2;
	scene.add(floor);

	const ceilGeo = track(new THREE.CircleGeometry(R, 160));
	const ceilMat = track(
		new THREE.MeshStandardMaterial({
			color: '#1b1b1e',
			roughness: 0.94,
			metalness: 0,
			side: THREE.BackSide
		})
	);
	const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
	ceiling.rotation.x = -Math.PI / 2;
	ceiling.position.y = H;
	scene.add(ceiling);

	// 3. Architectural Trim — Recessed Shadow-Gap Skirting & Ceiling Cove Reveal
	const skirtingMat = track(
		new THREE.MeshStandardMaterial({
			color: '#111114',
			roughness: 0.72,
			metalness: 0.08,
			side: THREE.DoubleSide
		})
	);
	const trimCatchMat = track(
		new THREE.MeshStandardMaterial({
			color: '#34343a',
			roughness: 0.42,
			metalness: 0.25,
			side: THREE.DoubleSide
		})
	);
	const coveGlowMat = track(new THREE.MeshBasicMaterial({ color: '#584d3e', side: THREE.DoubleSide }));

	const outerSkirtGeo = track(new THREE.CylinderGeometry(R - 0.014, R - 0.014, 0.16, 160, 1, true));
	const outerSkirt = new THREE.Mesh(outerSkirtGeo, skirtingMat);
	outerSkirt.position.y = 0.08;
	scene.add(outerSkirt);

	const outerTrimGeo = track(new THREE.CylinderGeometry(R - 0.016, R - 0.016, 0.014, 160, 1, true));
	const outerTrim = new THREE.Mesh(outerTrimGeo, trimCatchMat);
	outerTrim.position.y = 0.166;
	scene.add(outerTrim);

	const innerSkirtGeo = track(new THREE.CylinderGeometry(RIN + 0.014, RIN + 0.014, 0.16, 120, 1, true));
	const innerSkirt = new THREE.Mesh(innerSkirtGeo, skirtingMat);
	innerSkirt.position.y = 0.08;
	scene.add(innerSkirt);

	const innerTrimGeo = track(new THREE.CylinderGeometry(RIN + 0.016, RIN + 0.016, 0.014, 120, 1, true));
	const innerTrim = new THREE.Mesh(innerTrimGeo, trimCatchMat);
	innerTrim.position.y = 0.166;
	scene.add(innerTrim);

	const outerCoveGeo = track(new THREE.TorusGeometry(R - 0.09, 0.016, 6, 160));
	const outerCove = new THREE.Mesh(outerCoveGeo, coveGlowMat);
	outerCove.rotation.x = Math.PI / 2;
	outerCove.position.y = H - 0.04;
	scene.add(outerCove);

	const innerCoveGeo = track(new THREE.TorusGeometry(RIN + 0.09, 0.016, 6, 120));
	const innerCove = new THREE.Mesh(innerCoveGeo, coveGlowMat);
	innerCove.rotation.x = Math.PI / 2;
	innerCove.position.y = H - 0.04;
	scene.add(innerCove);

	// 4. Overhead Curved Track-Light Rails & Instanced Matte-Black Spotlights
	const trackRailY = 5.42;
	const outerTrackR = R - 1.48;
	const innerTrackR = RIN + 1.48;
	const trackRailMat = track(
		new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.44, metalness: 0.36 })
	);
	const rodMat = track(
		new THREE.MeshStandardMaterial({ color: '#222226', roughness: 0.42, metalness: 0.4 })
	);
	const lampBodyMat = track(
		new THREE.MeshStandardMaterial({ color: '#18181c', roughness: 0.46, metalness: 0.32 })
	);
	const lampLensMat = track(new THREE.MeshBasicMaterial({ color: '#fff3dc' }));

	const outerTrackGeo = track(new THREE.TorusGeometry(outerTrackR, 0.024, 8, 160));
	const outerTrack = new THREE.Mesh(outerTrackGeo, trackRailMat);
	outerTrack.rotation.x = Math.PI / 2;
	outerTrack.position.y = trackRailY;
	scene.add(outerTrack);

	const innerTrackGeo = track(new THREE.TorusGeometry(innerTrackR, 0.024, 8, 120));
	const innerTrack = new THREE.Mesh(innerTrackGeo, trackRailMat);
	innerTrack.rotation.x = Math.PI / 2;
	innerTrack.position.y = trackRailY;
	scene.add(innerTrack);

	const rodHeight = H - trackRailY;
	const rodGeo = track(new THREE.CylinderGeometry(0.008, 0.008, rodHeight, 6));
	const rodCount = 20;
	const rodInst = track(new THREE.InstancedMesh(rodGeo, rodMat, rodCount));
	const rodDummy = new THREE.Object3D();
	for (let i = 0; i < 12; i++) {
		const a = (i / 12) * Math.PI * 2;
		rodDummy.position.set(outerTrackR * Math.cos(a), trackRailY + rodHeight / 2, outerTrackR * Math.sin(a));
		rodDummy.rotation.set(0, 0, 0);
		rodDummy.updateMatrix();
		rodInst.setMatrixAt(i, rodDummy.matrix);
	}
	for (let i = 0; i < 8; i++) {
		const a = (i / 8) * Math.PI * 2;
		rodDummy.position.set(innerTrackR * Math.cos(a), trackRailY + rodHeight / 2, innerTrackR * Math.sin(a));
		rodDummy.rotation.set(0, 0, 0);
		rodDummy.updateMatrix();
		rodInst.setMatrixAt(12 + i, rodDummy.matrix);
	}
	rodInst.instanceMatrix.needsUpdate = true;
	scene.add(rodInst);

	const totalLights = OUTER_SLOTS + INNER_SLOTS;
	const lampBodyGeo = track(new THREE.CylinderGeometry(0.04, 0.05, 0.19, 10));
	lampBodyGeo.rotateX(Math.PI / 2);
	const lampLensGeo = track(new THREE.CircleGeometry(0.036, 10));
	lampLensGeo.translate(0, 0, 0.098);

	const lampBodyInst = track(new THREE.InstancedMesh(lampBodyGeo, lampBodyMat, totalLights));
	const lampLensInst = track(new THREE.InstancedMesh(lampLensGeo, lampLensMat, totalLights));
	const lampDummy = new THREE.Object3D();

	let lightIdx = 0;
	for (const a of outerAngles) {
		lampDummy.position.set(outerTrackR * Math.cos(a), trackRailY - 0.12, outerTrackR * Math.sin(a));
		lampDummy.lookAt((R - 0.02) * Math.cos(a), PY + 0.1, (R - 0.02) * Math.sin(a));
		lampDummy.updateMatrix();
		lampBodyInst.setMatrixAt(lightIdx, lampDummy.matrix);
		lampLensInst.setMatrixAt(lightIdx, lampDummy.matrix);
		lightIdx += 1;
	}
	for (const a of innerAngles) {
		lampDummy.position.set(innerTrackR * Math.cos(a), trackRailY - 0.12, innerTrackR * Math.sin(a));
		lampDummy.lookAt((RIN + 0.02) * Math.cos(a), PY + 0.1, (RIN + 0.02) * Math.sin(a));
		lampDummy.updateMatrix();
		lampBodyInst.setMatrixAt(lightIdx, lampDummy.matrix);
		lampLensInst.setMatrixAt(lightIdx, lampDummy.matrix);
		lightIdx += 1;
	}
	lampBodyInst.instanceMatrix.needsUpdate = true;
	lampLensInst.instanceMatrix.needsUpdate = true;
	scene.add(lampBodyInst);
	scene.add(lampLensInst);

	// 5. Minimalist Low Gallery Benches spaced cleanly along corridor midline
	const benchCount = 6;
	const benchRadius = (R + RIN) / 2;
	const benchTopTex = track(createWoodBenchTexture(THREE, maxAniso));
	const benchTopMat = track(
		new THREE.MeshStandardMaterial({ map: benchTopTex, roughness: 0.46, metalness: 0.04 })
	);
	const benchEdgeMat = track(
		new THREE.MeshStandardMaterial({ color: '#241e19', roughness: 0.56, metalness: 0.06 })
	);
	const benchLegMat = track(
		new THREE.MeshStandardMaterial({ color: '#16161a', roughness: 0.42, metalness: 0.52 })
	);
	const benchShadowTex = track(createShadowTexture(THREE));
	const benchShadowMat = track(
		new THREE.MeshBasicMaterial({
			map: benchShadowTex,
			transparent: true,
			depthWrite: false,
			opacity: 0.85
		})
	);

	const benchTopGeo = track(new THREE.BoxGeometry(2.15, 0.068, 0.56));
	const benchBevelGeo = track(new THREE.BoxGeometry(2.16, 0.014, 0.57));
	const benchLegGeo = track(new THREE.BoxGeometry(0.11, 0.36, 0.44));
	const benchShadowGeo = track(new THREE.PlaneGeometry(2.7, 1.15));
	benchShadowGeo.rotateX(-Math.PI / 2);

	for (let b = 0; b < benchCount; b++) {
		const a = ((b + 0.5) / benchCount) * Math.PI * 2;
		const benchGroup = new THREE.Group();
		benchGroup.position.set(benchRadius * Math.cos(a), 0, benchRadius * Math.sin(a));
		benchGroup.rotation.y = -a + Math.PI / 2;

		const bShadow = new THREE.Mesh(benchShadowGeo, benchShadowMat);
		bShadow.position.y = 0.005;
		benchGroup.add(bShadow);

		const seat = new THREE.Mesh(benchTopGeo, benchTopMat);
		seat.position.y = 0.394;
		benchGroup.add(seat);

		const seatRim = new THREE.Mesh(benchBevelGeo, benchEdgeMat);
		seatRim.position.y = 0.358;
		benchGroup.add(seatRim);

		const legL = new THREE.Mesh(benchLegGeo, benchLegMat);
		legL.position.set(-0.74, 0.18, 0);
		benchGroup.add(legL);

		const legR = new THREE.Mesh(benchLegGeo, benchLegMat);
		legR.position.set(0.74, 0.18, 0);
		benchGroup.add(legR);

		scene.add(benchGroup);
	}

	return { innerWall, trackRailY };
}
