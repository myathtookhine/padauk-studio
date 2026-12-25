import type * as ThreeTypes from 'three';
import type { HallPath } from './path';
import {
	createCorridorConcreteFloorTexture,
	createPlasterBumpTexture,
	createPlasterWallTexture,
	createShadowTexture,
	createWoodBenchTexture
} from './textures';

type THREEModule = typeof ThreeTypes;

export interface HallRoomConfig {
	path: HallPath;
	H: number;
	PY: number;
	outerUs: number[];
	innerUs: number[];
	maxAniso: number;
}

/**
 * Builds a closed vertical ribbon BufferGeometry along `path` at `lateralOffset`.
 * `faceSide`: 'inward' points normals along -N (for outer wall), 'outward' points along +N (for inner wall).
 */
function createVerticalRibbonGeo(
	THREE: THREEModule,
	path: HallPath,
	lateralOffset: number,
	yBottom: number,
	yTop: number,
	segments: number,
	faceSide: 'inward' | 'outward'
): ThreeTypes.BufferGeometry {
	const positions = new Float32Array((segments + 1) * 2 * 3);
	const normals = new Float32Array((segments + 1) * 2 * 3);
	const uvs = new Float32Array((segments + 1) * 2 * 2);
	const indices: number[] = [];
	const nSign = faceSide === 'outward' ? 1 : -1;

	for (let i = 0; i <= segments; i++) {
		const u = i / segments;
		const p = path.pointAtOffset(u, lateralOffset);
		const vBase = i * 2;

		// Bottom vertex
		positions[vBase * 3] = p.x;
		positions[vBase * 3 + 1] = yBottom;
		positions[vBase * 3 + 2] = p.z;
		normals[vBase * 3] = p.nx * nSign;
		normals[vBase * 3 + 1] = 0;
		normals[vBase * 3 + 2] = p.nz * nSign;
		uvs[vBase * 2] = u;
		uvs[vBase * 2 + 1] = 0;

		// Top vertex
		positions[(vBase + 1) * 3] = p.x;
		positions[(vBase + 1) * 3 + 1] = yTop;
		positions[(vBase + 1) * 3 + 2] = p.z;
		normals[(vBase + 1) * 3] = p.nx * nSign;
		normals[(vBase + 1) * 3 + 1] = 0;
		normals[(vBase + 1) * 3 + 2] = p.nz * nSign;
		uvs[(vBase + 1) * 2] = u;
		uvs[(vBase + 1) * 2 + 1] = 1;

		if (i < segments) {
			const b0 = vBase;
			const t0 = vBase + 1;
			const b1 = vBase + 2;
			const t1 = vBase + 3;
			if (faceSide === 'outward') {
				indices.push(b0, b1, t0, b1, t1, t0);
			} else {
				indices.push(b0, t0, b1, b1, t0, t1);
			}
		}
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
	geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
	geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
	geo.setIndex(indices);
	return geo;
}

/**
 * Builds a closed horizontal corridor strip (floor or ceiling) between `innerOffset` and `outerOffset`.
 */
function createHorizontalRibbonGeo(
	THREE: THREEModule,
	path: HallPath,
	innerOffset: number,
	outerOffset: number,
	y: number,
	segments: number,
	faceUp: boolean
): ThreeTypes.BufferGeometry {
	const positions = new Float32Array((segments + 1) * 2 * 3);
	const normals = new Float32Array((segments + 1) * 2 * 3);
	const uvs = new Float32Array((segments + 1) * 2 * 2);
	const indices: number[] = [];
	const ny = faceUp ? 1 : -1;

	for (let i = 0; i <= segments; i++) {
		const u = i / segments;
		const pIn = path.pointAtOffset(u, innerOffset);
		const pOut = path.pointAtOffset(u, outerOffset);
		const vBase = i * 2;

		// Inner edge vertex
		positions[vBase * 3] = pIn.x;
		positions[vBase * 3 + 1] = y;
		positions[vBase * 3 + 2] = pIn.z;
		normals[vBase * 3] = 0;
		normals[vBase * 3 + 1] = ny;
		normals[vBase * 3 + 2] = 0;
		uvs[vBase * 2] = u;
		uvs[vBase * 2 + 1] = 0;

		// Outer edge vertex
		positions[(vBase + 1) * 3] = pOut.x;
		positions[(vBase + 1) * 3 + 1] = y;
		positions[(vBase + 1) * 3 + 2] = pOut.z;
		normals[(vBase + 1) * 3] = 0;
		normals[(vBase + 1) * 3 + 1] = ny;
		normals[(vBase + 1) * 3 + 2] = 0;
		uvs[(vBase + 1) * 2] = u;
		uvs[(vBase + 1) * 2 + 1] = 1;

		if (i < segments) {
			const i0 = vBase;
			const o0 = vBase + 1;
			const i1 = vBase + 2;
			const o1 = vBase + 3;
			if (faceUp) {
				indices.push(i0, o0, i1, o0, o1, i1);
			} else {
				indices.push(i0, i1, o0, i1, o1, o0);
			}
		}
	}

	const geo = new THREE.BufferGeometry();
	geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
	geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
	geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
	geo.setIndex(indices);
	return geo;
}

/**
 * Builds a closed TubeGeometry rail along `path` at `(lateralOffset, y)`.
 */
function createTrackTubeGeo(
	THREE: THREEModule,
	path: HallPath,
	lateralOffset: number,
	y: number,
	radius: number,
	tubularSegments: number
): ThreeTypes.TubeGeometry {
	const pts: ThreeTypes.Vector3[] = [];
	const ctrlCount = 96;
	for (let i = 0; i < ctrlCount; i++) {
		const p = path.pointAtOffset(i / ctrlCount, lateralOffset);
		pts.push(new THREE.Vector3(p.x, y, p.z));
	}
	const curve = new THREE.CatmullRomCurve3(pts, true, 'centripetal');
	return new THREE.TubeGeometry(curve, tubularSegments, radius, 8, true);
}

export function buildHallRoom(
	THREE: THREEModule,
	scene: ThreeTypes.Scene,
	cfg: HallRoomConfig,
	track: <T extends { dispose: () => void }>(res: T) => T
): { innerWall: ThreeTypes.Mesh; trackRailY: number; benchTargets: ThreeTypes.Mesh[] } {
	const { path, H, PY, outerUs, innerUs, maxAniso } = cfg;
	const hw = path.halfWidth;
	const SEG = 240;
	const wallRepeat = Math.max(14, Math.round(path.totalLength / 6.4));

	// 1. Matte plaster / micro-cement curved ribbon walls (physically lit with plaster bump)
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
			wallRepeat,
			maxAniso
		)
	);
	const outerWallBump = track(createPlasterBumpTexture(THREE, wallRepeat, maxAniso));
	const outerWallGeo = track(createVerticalRibbonGeo(THREE, path, hw, 0, H, SEG, 'inward'));
	const outerWallMat = track(
		new THREE.MeshStandardMaterial({
			map: outerWallTex,
			bumpMap: outerWallBump,
			bumpScale: 0.012,
			roughness: 0.88,
			metalness: 0.02
		})
	);
	const outerWall = new THREE.Mesh(outerWallGeo, outerWallMat);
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
			Math.max(10, Math.round(wallRepeat * 0.85)),
			maxAniso
		)
	);
	const innerWallBump = track(
		createPlasterBumpTexture(THREE, Math.max(10, Math.round(wallRepeat * 0.85)), maxAniso)
	);
	const innerWallGeo = track(createVerticalRibbonGeo(THREE, path, -hw, 0, H, SEG, 'outward'));
	const innerWallMat = track(
		new THREE.MeshStandardMaterial({
			map: innerWallTex,
			bumpMap: innerWallBump,
			bumpScale: 0.012,
			roughness: 0.88,
			metalness: 0.02
		})
	);
	const innerWall = new THREE.Mesh(innerWallGeo, innerWallMat);
	innerWall.userData.blocking = true;
	scene.add(innerWall);

	// 2. Dark polished concrete ribbon floor & matte ceiling
	const floorRepeat = Math.max(14, Math.round(path.totalLength / 6.5));
	const floorTex = track(createCorridorConcreteFloorTexture(THREE, floorRepeat, maxAniso));
	const floorGeo = track(createHorizontalRibbonGeo(THREE, path, -hw - 0.05, hw + 0.05, 0, SEG, true));
	const floorMat = track(
		new THREE.MeshStandardMaterial({
			map: floorTex,
			roughness: 0.34,
			metalness: 0.08
		})
	);
	scene.add(new THREE.Mesh(floorGeo, floorMat));

	const ceilGeo = track(createHorizontalRibbonGeo(THREE, path, -hw - 0.05, hw + 0.05, H, SEG, false));
	const ceilMat = track(
		new THREE.MeshStandardMaterial({
			color: '#1b1b1e',
			roughness: 0.94,
			metalness: 0
		})
	);
	scene.add(new THREE.Mesh(ceilGeo, ceilMat));

	// 3. Architectural Trim — Recessed Shadow-Gap Skirting & Ceiling Cove Reveal
	const skirtingMat = track(
		new THREE.MeshStandardMaterial({
			color: '#111114',
			roughness: 0.72,
			metalness: 0.08
		})
	);
	const trimCatchMat = track(
		new THREE.MeshStandardMaterial({
			color: '#34343a',
			roughness: 0.42,
			metalness: 0.25
		})
	);
	const coveGlowMat = track(new THREE.MeshBasicMaterial({ color: '#584d3e' }));

	scene.add(
		new THREE.Mesh(
			track(createVerticalRibbonGeo(THREE, path, hw - 0.014, 0, 0.16, SEG, 'inward')),
			skirtingMat
		)
	);
	scene.add(
		new THREE.Mesh(
			track(createVerticalRibbonGeo(THREE, path, hw - 0.016, 0.159, 0.173, SEG, 'inward')),
			trimCatchMat
		)
	);
	scene.add(
		new THREE.Mesh(
			track(createVerticalRibbonGeo(THREE, path, -hw + 0.014, 0, 0.16, SEG, 'outward')),
			skirtingMat
		)
	);
	scene.add(
		new THREE.Mesh(
			track(createVerticalRibbonGeo(THREE, path, -hw + 0.016, 0.159, 0.173, SEG, 'outward')),
			trimCatchMat
		)
	);

	scene.add(
		new THREE.Mesh(
			track(createTrackTubeGeo(THREE, path, hw - 0.09, H - 0.04, 0.016, SEG)),
			coveGlowMat
		)
	);
	scene.add(
		new THREE.Mesh(
			track(createTrackTubeGeo(THREE, path, -hw + 0.09, H - 0.04, 0.016, SEG)),
			coveGlowMat
		)
	);

	// 4. Overhead Curved Track-Light Rails & Instanced Matte-Black Spotlights
	const trackRailY = 5.42;
	const outerTrackOffset = hw - 1.48;
	const innerTrackOffset = -hw + 1.48;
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

	scene.add(
		new THREE.Mesh(
			track(createTrackTubeGeo(THREE, path, outerTrackOffset, trackRailY, 0.024, SEG)),
			trackRailMat
		)
	);
	scene.add(
		new THREE.Mesh(
			track(createTrackTubeGeo(THREE, path, innerTrackOffset, trackRailY, 0.024, SEG)),
			trackRailMat
		)
	);

	// Suspension rods holding track rails from ceiling
	const rodHeight = H - trackRailY;
	const rodGeo = track(new THREE.CylinderGeometry(0.008, 0.008, rodHeight, 6));
	const rodCount = 24;
	const rodInst = track(new THREE.InstancedMesh(rodGeo, rodMat, rodCount));
	const rodDummy = new THREE.Object3D();
	for (let i = 0; i < 14; i++) {
		const p = path.pointAtOffset(i / 14, outerTrackOffset);
		rodDummy.position.set(p.x, trackRailY + rodHeight / 2, p.z);
		rodDummy.rotation.set(0, 0, 0);
		rodDummy.updateMatrix();
		rodInst.setMatrixAt(i, rodDummy.matrix);
	}
	for (let i = 0; i < 10; i++) {
		const p = path.pointAtOffset(i / 10, innerTrackOffset);
		rodDummy.position.set(p.x, trackRailY + rodHeight / 2, p.z);
		rodDummy.rotation.set(0, 0, 0);
		rodDummy.updateMatrix();
		rodInst.setMatrixAt(14 + i, rodDummy.matrix);
	}
	rodInst.instanceMatrix.needsUpdate = true;
	scene.add(rodInst);

	// Instanced cylindrical gallery spotlight cans + glowing 3000K lenses aimed at every painting
	const totalLights = outerUs.length + innerUs.length;
	const lampBodyGeo = track(new THREE.CylinderGeometry(0.04, 0.05, 0.19, 10));
	lampBodyGeo.rotateX(Math.PI / 2);
	const lampLensGeo = track(new THREE.CircleGeometry(0.036, 10));
	lampLensGeo.translate(0, 0, 0.098);

	const lampBodyInst = track(new THREE.InstancedMesh(lampBodyGeo, lampBodyMat, totalLights));
	const lampLensInst = track(new THREE.InstancedMesh(lampLensGeo, lampLensMat, totalLights));
	const lampDummy = new THREE.Object3D();

	let lightIdx = 0;
	for (const u of outerUs) {
		const src = path.pointAtOffset(u, outerTrackOffset);
		const dst = path.pointAtOffset(u, hw - 0.02);
		lampDummy.position.set(src.x, trackRailY - 0.12, src.z);
		lampDummy.lookAt(dst.x, PY + 0.1, dst.z);
		lampDummy.updateMatrix();
		lampBodyInst.setMatrixAt(lightIdx, lampDummy.matrix);
		lampLensInst.setMatrixAt(lightIdx, lampDummy.matrix);
		lightIdx += 1;
	}
	for (const u of innerUs) {
		const src = path.pointAtOffset(u, innerTrackOffset);
		const dst = path.pointAtOffset(u, -hw + 0.02);
		lampDummy.position.set(src.x, trackRailY - 0.12, src.z);
		lampDummy.lookAt(dst.x, PY + 0.1, dst.z);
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

	const benchTargets: ThreeTypes.Mesh[] = [];
	for (let b = 0; b < benchCount; b++) {
		const u = (b + 0.5) / benchCount;
		const s = path.sampleAtU(u);
		const benchGroup = new THREE.Group();
		benchGroup.position.set(s.x, 0, s.z);
		// Orient bench lengthwise (+X local axis) along corridor tangent (tx, tz)
		benchGroup.rotation.y = Math.atan2(-s.tz, s.tx);

		const bShadow = new THREE.Mesh(benchShadowGeo, benchShadowMat);
		bShadow.position.y = 0.005;
		benchGroup.add(bShadow);

		const seat = new THREE.Mesh(benchTopGeo, benchTopMat);
		seat.position.y = 0.394;
		seat.userData.benchU = u;
		benchGroup.add(seat);
		benchTargets.push(seat);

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

	return { innerWall, trackRailY, benchTargets };
}
