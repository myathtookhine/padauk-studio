import type * as ThreeTypes from 'three';
import {
	createKalawMountainsTexture,
	createMistTexture,
	createPlasterWallTexture,
	createSnowflakeTexture,
	createSteamTexture,
	createWoodFloorTexture
} from './textures';
import { mergeStaticMeshes } from './merge';

type THREEModule = typeof ThreeTypes;

export const ROOM_W = 10; // X: -5 .. +5
export const ROOM_D = 8.4; // Z: -4.2 .. +4.2
export const ROOM_H = 3.4; // Y: 0 .. 3.4

export const ROOM_BOUNDS = {
	minX: -ROOM_W / 2 + 0.65,
	maxX: ROOM_W / 2 - 0.65,
	minZ: -ROOM_D / 2 + 0.65,
	maxZ: ROOM_D / 2 - 0.65
};

export interface BuiltRoom {
	group: ThreeTypes.Group;
	floorMesh: ThreeTypes.Mesh;
	balconyTarget: ThreeTypes.Mesh;
	updateEnvironment: (elapsedSec: number) => void;
}

/**
 * Builds the sunlit Golden Afternoon apartment studio shell:
 * - Wide-plank teak floorboards, lime-plaster walls, dark timber baseboards
 * - Slightly open wooden apartment door (South-East wall) with hallway depth
 * - Half-open hinged casement window & parted sheer curtains (North wall)
 * - 3D Misty Kalaw Highland Town vista outside the window (pine hills, valley cottages,
 *   hill pagoda, distant Shan mountain ridges, and softly drifting valley fog)
 */
export function buildStudioRoom(THREE: THREEModule, maxAniso: number): BuiltRoom {
	const group = new THREE.Group();
	group.name = 'HomeStudioRoom';

	const floorTex = createWoodFloorTexture(THREE, maxAniso);
	const wallTex = createPlasterWallTexture(THREE);
	const mountainsTex = createKalawMountainsTexture(THREE);
	const mistTex = createMistTexture(THREE);
	const steamTex = createSteamTexture(THREE);
	const snowTex = createSnowflakeTexture(THREE);

	// 1. Floor (richer darker teak for cozy warm lamp-lit studio)
	const floorMat = new THREE.MeshStandardMaterial({
		map: floorTex,
		color: 0xc2ab94,
		roughness: 0.78,
		metalness: 0.04
	});
	const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
	floorMesh.rotation.x = -Math.PI / 2;
	floorMesh.name = 'StudioFloor';
	group.add(floorMesh);

	// 2. Ceiling (dimmed warm plaster so ceiling feels intimate and cozy)
	const ceilingMat = new THREE.MeshStandardMaterial({
		color: 0xc7beb0,
		roughness: 0.95,
		metalness: 0
	});
	const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), ceilingMat);
	ceiling.rotation.x = Math.PI / 2;
	ceiling.position.y = ROOM_H;
	group.add(ceiling);

	// 3. Walls (warmer, toned-down plaster for cozy lamp-lit mood)
	const wallMat = new THREE.MeshStandardMaterial({
		map: wallTex,
		color: 0xd0c6b8,
		roughness: 0.92,
		metalness: 0
	});

	const frameWoodMat = new THREE.MeshStandardMaterial({
		color: 0x4e3725,
		roughness: 0.65,
		metalness: 0.05
	});

	// West wall (x = -5)
	const westWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wallMat);
	westWall.rotation.y = Math.PI / 2;
	westWall.position.set(-ROOM_W / 2, ROOM_H / 2, 0);
	group.add(westWall);

	// East wall (x = +5)
	const eastWall = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_D, ROOM_H), wallMat);
	eastWall.rotation.y = -Math.PI / 2;
	eastWall.position.set(ROOM_W / 2, ROOM_H / 2, 0);
	group.add(eastWall);

	// South wall (z = +4.2) — framed around a slightly open wooden door at x = 3.92 (width 1.02m, height 2.24m)
	const doorW = 1.02;
	const doorH = 2.24;
	const doorCenterX = 3.92;
	const doorLeftX = doorCenterX - doorW / 2; // 3.41
	const doorRightX = doorCenterX + doorW / 2; // 4.43

	const southLeftW = doorLeftX - -ROOM_W / 2; // 8.41
	const southLeft = new THREE.Mesh(new THREE.PlaneGeometry(southLeftW, ROOM_H), wallMat);
	southLeft.rotation.y = Math.PI;
	southLeft.position.set(-ROOM_W / 2 + southLeftW / 2, ROOM_H / 2, ROOM_D / 2);
	group.add(southLeft);

	const southRightW = ROOM_W / 2 - doorRightX; // 0.57
	const southRight = new THREE.Mesh(new THREE.PlaneGeometry(southRightW, ROOM_H), wallMat);
	southRight.rotation.y = Math.PI;
	southRight.position.set(doorRightX + southRightW / 2, ROOM_H / 2, ROOM_D / 2);
	group.add(southRight);

	const southOverDoorH = ROOM_H - doorH;
	const southOverDoor = new THREE.Mesh(new THREE.PlaneGeometry(doorW, southOverDoorH), wallMat);
	southOverDoor.rotation.y = Math.PI;
	southOverDoor.position.set(doorCenterX, doorH + southOverDoorH / 2, ROOM_D / 2);
	group.add(southOverDoor);

	// -------------------------------------------------------------------------
	// 3b. Slightly Open Apartment Door (South-East wall) + Warm Hallway Alcove
	// -------------------------------------------------------------------------
	const doorAlcove = new THREE.Group();
	doorAlcove.position.set(doorCenterX, 0, ROOM_D / 2);

	// Hallway backdrop behind the open crack
	const hallwayBack = new THREE.Mesh(
		new THREE.PlaneGeometry(doorW + 0.4, doorH + 0.2),
		new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.92 })
	);
	hallwayBack.rotation.y = Math.PI;
	hallwayBack.position.set(0, doorH / 2, 0.72);
	doorAlcove.add(hallwayBack);

	const hallwayFloor = new THREE.Mesh(
		new THREE.PlaneGeometry(doorW + 0.4, 0.75),
		new THREE.MeshStandardMaterial({ color: 0x5c422c, roughness: 0.8 })
	);
	hallwayFloor.rotation.x = -Math.PI / 2;
	hallwayFloor.position.set(0, 0.002, 0.36);
	doorAlcove.add(hallwayFloor);

	for (const sx of [-1, 1]) {
		const sideHall = new THREE.Mesh(
			new THREE.PlaneGeometry(0.75, doorH + 0.1),
			new THREE.MeshStandardMaterial({ color: 0x615244, roughness: 0.92 })
		);
		sideHall.rotation.y = sx * -Math.PI / 2;
		sideHall.position.set(sx * (doorW / 2 + 0.02), doorH / 2, 0.36);
		doorAlcove.add(sideHall);
	}

	// Doorframe casing (jambs + header)
	const jambGeo = new THREE.BoxGeometry(0.065, doorH + 0.05, 0.12);
	const jambL = new THREE.Mesh(jambGeo, frameWoodMat);
	jambL.position.set(-doorW / 2 - 0.02, doorH / 2, -0.01);
	doorAlcove.add(jambL);

	const jambR = new THREE.Mesh(jambGeo, frameWoodMat);
	jambR.position.set(doorW / 2 + 0.02, doorH / 2, -0.01);
	doorAlcove.add(jambR);

	const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.17, 0.075, 0.12), frameWoodMat);
	lintel.position.set(0, doorH + 0.025, -0.01);
	doorAlcove.add(lintel);

	// Hinged wooden door leaf — slightly ajar (~22 degrees inward)
	const doorPivot = new THREE.Group();
	doorPivot.position.set(doorW / 2 - 0.02, 0, 0.01);
	doorPivot.rotation.y = 0.38; // swings slightly inward toward the room

	const doorWoodMat = new THREE.MeshStandardMaterial({
		color: 0x6f4a2d,
		roughness: 0.68,
		metalness: 0.05
	});
	const doorPanelMat = new THREE.MeshStandardMaterial({
		color: 0x613f25,
		roughness: 0.72,
		metalness: 0.04
	});
	const brassMat = new THREE.MeshStandardMaterial({
		color: 0xd6a84f,
		roughness: 0.32,
		metalness: 0.82
	});

	const leaf = new THREE.Mesh(new THREE.BoxGeometry(doorW - 0.03, doorH - 0.02, 0.045), doorWoodMat);
	leaf.position.set(-(doorW - 0.03) / 2, (doorH - 0.02) / 2, 0);
	doorPivot.add(leaf);

	// Decorative recessed wood panels on interior face
	for (const py of [0.58, 1.54]) {
		const panel = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.68, 0.68, 0.054), doorPanelMat);
		panel.position.set(-(doorW - 0.03) / 2, py, 0);
		doorPivot.add(panel);
	}

	// Brass doorknob & plate
	const knobPlate = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.13, 0.055), brassMat);
	knobPlate.position.set(-doorW + 0.14, 1.02, 0);
	doorPivot.add(knobPlate);

	const knob = new THREE.Mesh(new THREE.SphereGeometry(0.026, 12, 10), brassMat);
	knob.position.set(-doorW + 0.14, 1.02, -0.052);
	doorPivot.add(knob);

	doorAlcove.add(doorPivot);

	// Subtle warm hallway light glow peeking through the slightly open door crack
	const doorGlow = new THREE.PointLight(0xffcf88, 0.45, 3.2, 1.8);
	doorGlow.position.set(-0.22, 1.45, 0.35);
	doorAlcove.add(doorGlow);

	group.add(doorAlcove);

	// -------------------------------------------------------------------------
	// 4. North Wall (z = -4.2) + Half-Open Window & Parted Curtains
	// -------------------------------------------------------------------------
	const winW = 3.6;
	const winBottom = 0.75;
	const winTop = 2.85;
	const winH = winTop - winBottom;
	const winCenterY = winBottom + winH / 2;
	const sideW = (ROOM_W - winW) / 2;

	const northLeft = new THREE.Mesh(new THREE.PlaneGeometry(sideW, ROOM_H), wallMat);
	northLeft.position.set(-ROOM_W / 2 + sideW / 2, ROOM_H / 2, -ROOM_D / 2);
	group.add(northLeft);

	const northRight = new THREE.Mesh(new THREE.PlaneGeometry(sideW, ROOM_H), wallMat);
	northRight.position.set(ROOM_W / 2 - sideW / 2, ROOM_H / 2, -ROOM_D / 2);
	group.add(northRight);

	const northBottom = new THREE.Mesh(new THREE.PlaneGeometry(winW, winBottom), wallMat);
	northBottom.position.set(0, winBottom / 2, -ROOM_D / 2);
	group.add(northBottom);

	const topH = ROOM_H - winTop;
	const northTop = new THREE.Mesh(new THREE.PlaneGeometry(winW, topH), wallMat);
	northTop.position.set(0, winTop + topH / 2, -ROOM_D / 2);
	group.add(northTop);

	// Window outer frame + deep sill
	const addBar = (
		parent: ThreeTypes.Object3D,
		w: number,
		h: number,
		d: number,
		x: number,
		y: number,
		z: number
	) => {
		const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameWoodMat);
		m.position.set(x, y, z);
		parent.add(m);
	};

	const wz = -ROOM_D / 2 - 0.04;
	addBar(group, winW + 0.14, 0.08, 0.16, 0, winTop, wz);
	addBar(group, winW + 0.14, 0.08, 0.16, 0, winBottom, wz);
	addBar(group, 0.08, winH, 0.16, -winW / 2, winCenterY, wz);
	addBar(group, 0.08, winH, 0.16, winW / 2, winCenterY, wz);

	// Deep timber window sill
	const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.28, 0.055, 0.28), frameWoodMat);
	sill.position.set(0, winBottom - 0.02, -ROOM_D / 2 + 0.06);
	group.add(sill);

	// Steaming Shan Tea Cup on the right side of the window sill
	const teaGroup = new THREE.Group();
	teaGroup.position.set(1.12, winBottom + 0.008, -ROOM_D / 2 + 0.08);

	const saucer = new THREE.Mesh(
		new THREE.CylinderGeometry(0.065, 0.052, 0.01, 16),
		new THREE.MeshStandardMaterial({ color: 0x6b4731, roughness: 0.78 })
	);
	saucer.position.y = 0.005;
	teaGroup.add(saucer);

	const cup = new THREE.Mesh(
		new THREE.CylinderGeometry(0.044, 0.034, 0.072, 16),
		new THREE.MeshStandardMaterial({ color: 0x8e5638, roughness: 0.72 })
	);
	cup.position.y = 0.044;
	teaGroup.add(cup);

	const teaLiquid = new THREE.Mesh(
		new THREE.CircleGeometry(0.04, 14),
		new THREE.MeshStandardMaterial({ color: 0x9c6e26, roughness: 0.25 })
	);
	teaLiquid.rotation.x = -Math.PI / 2;
	teaLiquid.position.y = 0.076;
	teaGroup.add(teaLiquid);

	// 2 rising translucent steam wisps above the tea cup
	const steamWisps: Array<{ mesh: ThreeTypes.Mesh; phase: number; baseY: number }> = [];
	for (let i = 0; i < 2; i++) {
		const wispMat = new THREE.MeshBasicMaterial({
			map: steamTex,
			transparent: true,
			opacity: 0.42,
			depthWrite: false,
			side: THREE.DoubleSide
		});
		const wisp = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.24), wispMat);
		wisp.position.set((i - 0.5) * 0.02, 0.17 + i * 0.04, 0);
		wisp.rotation.y = i * 0.8;
		teaGroup.add(wisp);
		steamWisps.push({ mesh: wisp, phase: i * Math.PI, baseY: 0.15 });
	}
	group.add(teaGroup);

	// Invisible raycast plane across the open window for Interactive Balcony Peek
	const balconyTarget = new THREE.Mesh(
		new THREE.PlaneGeometry(winW - 0.4, winH - 0.2),
		new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
	);
	balconyTarget.position.set(0, winCenterY, -ROOM_D / 2 - 0.08);
	balconyTarget.name = 'BalconyPeekTarget';
	group.add(balconyTarget);

	// Half-open hinged casement window sashes (swung outward into the Kalaw breeze)
	const glassMat = new THREE.MeshStandardMaterial({
		color: 0xf4f8fa,
		transparent: true,
		opacity: 0.14,
		roughness: 0.08,
		metalness: 0.15,
		side: THREE.DoubleSide
	});

	const buildCasementSash = (side: -1 | 1, openAngle: number) => {
		const sashW = winW / 2 - 0.05;
		const sashH = winH - 0.08;
		const pivot = new THREE.Group();
		pivot.position.set(side * (winW / 2 - 0.04), winCenterY, wz - 0.02);
		pivot.rotation.y = side * openAngle;

		const dir = -side; // extends toward window center
		const cx = dir * (sashW / 2);

		// Sash perimeter + muntin bars
		addBar(pivot, sashW, 0.045, 0.045, cx, sashH / 2 - 0.022, 0);
		addBar(pivot, sashW, 0.045, 0.045, cx, -sashH / 2 + 0.022, 0);
		addBar(pivot, 0.045, sashH, 0.045, dir * 0.022, 0, 0);
		addBar(pivot, 0.045, sashH, 0.045, dir * (sashW - 0.022), 0, 0);
		// Cross muntins
		addBar(pivot, 0.026, sashH, 0.032, cx, 0, 0);
		addBar(pivot, sashW, 0.026, 0.032, cx, sashH * 0.08, 0);

		const pane = new THREE.Mesh(new THREE.PlaneGeometry(sashW - 0.06, sashH - 0.06), glassMat);
		pane.position.set(cx, 0, 0);
		pivot.add(pane);

		group.add(pivot);
	};

	// Both casement leaves half-open outward (~48° and ~38°)
	buildCasementSash(-1, -0.82);
	buildCasementSash(1, 0.66);

	// Parted sheer linen curtains (drawn half-open to the sides, gently swaying in breeze)
	const curtainMat = new THREE.MeshStandardMaterial({
		color: 0xfbf4e8,
		roughness: 0.92,
		transparent: true,
		opacity: 0.72,
		side: THREE.DoubleSide
	});
	const curtainRod = new THREE.Mesh(
		new THREE.CylinderGeometry(0.015, 0.015, winW + 0.95, 10),
		new THREE.MeshStandardMaterial({ color: 0x2f2822, roughness: 0.4, metalness: 0.65 })
	);
	curtainRod.rotation.z = Math.PI / 2;
	curtainRod.position.set(0, winTop + 0.16, -ROOM_D / 2 + 0.11);
	group.add(curtainRod);

	const animatedCurtains: ThreeTypes.Mesh[] = [];
	for (const side of [-1, 1] as const) {
		// Drawn back to the outer sides so the middle ~70% of the window is wide open
		const curtain = new THREE.Mesh(new THREE.PlaneGeometry(0.76, winH + 0.62), curtainMat);
		curtain.position.set(side * (winW / 2 + 0.16), winCenterY - 0.12, -ROOM_D / 2 + 0.12);
		curtain.rotation.y = side * -0.22;
		curtain.userData.baseRotY = curtain.rotation.y;
		curtain.userData.side = side;
		group.add(curtain);
		animatedCurtains.push(curtain);
	}

	// -------------------------------------------------------------------------
	// 5. Outside 3D Misty Kalaw Mountain Town Vista (High Elevation Overlook!)
	// -------------------------------------------------------------------------
	const outside = new THREE.Group();
	outside.name = 'KalawVista';

	// Wooden balcony railing just outside the window (emphasizes high hillside elevation)
	const railY = 0.66;
	const railZ = -ROOM_D / 2 - 0.62;
	addBar(outside, 4.4, 0.055, 0.065, 0, railY, railZ);
	addBar(outside, 4.4, 0.035, 0.04, 0, railY - 0.34, railZ);
	for (let rx = -2.0; rx <= 2.0; rx += 0.4) {
		addBar(outside, 0.035, 0.72, 0.035, rx, railY - 0.36, railZ);
	}

	// Curved distant Shan highland mountain range & foggy golden sky backdrop
	const vistaGeo = new THREE.CylinderGeometry(34, 34, 24, 32, 1, true, Math.PI * 0.68, Math.PI * 0.64);
	const vistaMat = new THREE.MeshBasicMaterial({
		map: mountainsTex,
		side: THREE.BackSide,
		fog: false
	});
	const vistaBackdrop = new THREE.Mesh(vistaGeo, vistaMat);
	vistaBackdrop.position.set(0, 1.5, -2.5);
	outside.add(vistaBackdrop);

	// Sloped hillside terrain descending down into the misty valley below
	const hillMat = new THREE.MeshStandardMaterial({
		color: 0x4b634d,
		roughness: 0.95,
		metalness: 0
	});
	const valleyFloor = new THREE.Mesh(new THREE.PlaneGeometry(44, 28), hillMat);
	valleyFloor.rotation.x = -Math.PI / 2 + 0.22; // slopes down away from the house
	valleyFloor.position.set(0, -4.6, -15.5);
	outside.add(valleyFloor);

	// Kalaw Highland Pine Trees descending the hillside
	const pineTrunkMat = new THREE.MeshStandardMaterial({ color: 0x4c3726, roughness: 0.9 });
	const pineLeafMatA = new THREE.MeshStandardMaterial({ color: 0x2f4f38, roughness: 0.88 });
	const pineLeafMatB = new THREE.MeshStandardMaterial({ color: 0x3b5e44, roughness: 0.88 });

	const addPineTree = (px: number, py: number, pz: number, scale: number, alt: boolean) => {
		const tree = new THREE.Group();
		tree.position.set(px, py, pz);
		tree.scale.setScalar(scale);

		const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.2, 6), pineTrunkMat);
		trunk.position.y = 0.6;
		tree.add(trunk);

		const mat = alt ? pineLeafMatA : pineLeafMatB;
		const tiers: Array<[number, number, number]> = [
			[1.05, 1.45, 1.2],
			[0.82, 1.25, 1.95],
			[0.54, 1.05, 2.6]
		];
		for (const [r, h, y] of tiers) {
			const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), mat);
			cone.position.y = y;
			tree.add(cone);
		}
		outside.add(tree);
	};

	const pinePlacements: Array<[number, number, number, number]> = [
		[-4.8, -3.1, -8.2, 1.15],
		[-2.9, -3.5, -9.4, 1.0],
		[3.1, -3.4, -8.8, 1.1],
		[5.2, -3.0, -9.8, 1.25],
		[-6.2, -3.8, -12.5, 1.3],
		[-1.6, -4.2, -12.8, 0.92],
		[1.9, -4.1, -12.2, 0.96],
		[6.4, -3.7, -13.2, 1.2],
		[-4.1, -4.6, -15.8, 1.15],
		[4.3, -4.5, -16.2, 1.1],
		[-0.5, -5.0, -18.0, 1.0],
		[2.8, -5.1, -19.2, 1.05]
	];
	pinePlacements.forEach(([x, y, z, s], idx) => addPineTree(x, y, z, s, idx % 2 === 0));

	// -------------------------------------------------------------------------
	// Kalaw Valley Town: 1-story cottages, 2-story & 3-story buildings,
	// colonial bungalows, and highland hotels nestled in the winter valley
	// -------------------------------------------------------------------------
	const wallCreamMat = new THREE.MeshStandardMaterial({ color: 0xe7ddd0, roughness: 0.9 });
	const wallWarmStoneMat = new THREE.MeshStandardMaterial({ color: 0xd9cbb8, roughness: 0.9 });
	const wallTimberMat = new THREE.MeshStandardMaterial({ color: 0x7a593d, roughness: 0.88 });
	const roofRedMat = new THREE.MeshStandardMaterial({ color: 0x9c4b37, roughness: 0.85 });
	const roofTealMat = new THREE.MeshStandardMaterial({ color: 0x466664, roughness: 0.85 });
	const roofOchreMat = new THREE.MeshStandardMaterial({ color: 0xab773f, roughness: 0.85 });
	const roofSlateMat = new THREE.MeshStandardMaterial({ color: 0x4b535c, roughness: 0.85 });
	const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffd57a });
	const softWinMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });

	const roofMats = [roofRedMat, roofTealMat, roofOchreMat, roofSlateMat];
	const wallMats = [wallCreamMat, wallWarmStoneMat, wallTimberMat];

	const addWindowGrid = (
		parent: ThreeTypes.Group,
		w: number,
		h: number,
		d: number,
		floors: number,
		cols: number
	) => {
		const winW = Math.min(0.18, (w * 0.62) / cols);
		const winH = Math.min(0.22, (h / floors) * 0.44);
		for (let f = 0; f < floors; f++) {
			const wy = (f + 0.52) * (h / floors);
			for (let c = 0; c < cols; c++) {
				const wx = cols === 1 ? 0 : -w * 0.3 + (c / (cols - 1)) * (w * 0.6);
				const mat = (f + c) % 3 === 0 ? softWinMat : warmWinMat;
				const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), mat);
				pane.position.set(wx, wy, d / 2 + 0.012);
				parent.add(pane);
			}
		}
	};

	// 1-story, 2-story, and 3-story town buildings
	const addTownBuilding = (
		cx: number,
		cy: number,
		cz: number,
		w: number,
		d: number,
		floors: 1 | 2 | 3,
		rotY: number,
		roofIdx: number,
		wallIdx = 0
	) => {
		const h = floors * 0.56 + 0.08;
		const bldg = new THREE.Group();
		bldg.position.set(cx, cy, cz);
		bldg.rotation.y = rotY;

		const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMats[wallIdx % wallMats.length]);
		body.position.y = h / 2;
		bldg.add(body);

		const roofMat = roofMats[roofIdx % roofMats.length];
		if (floors === 3) {
			// 3-story town building with low-pitched gable / hipped roof + upper parapet trim
			const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.1, d + 0.08), roofMat);
			cap.position.y = h + 0.05;
			bldg.add(cap);
			const topRoof = new THREE.Mesh(
				new THREE.ConeGeometry(Math.max(w, d) * 0.72, 0.36, 4),
				roofMat
			);
			topRoof.rotation.y = Math.PI / 4;
			topRoof.position.y = h + 0.28;
			bldg.add(topRoof);
		} else {
			const roof = new THREE.Mesh(
				new THREE.ConeGeometry(Math.max(w, d) * 0.78, 0.44, 4),
				roofMat
			);
			roof.rotation.y = Math.PI / 4;
			roof.position.y = h + 0.22;
			bldg.add(roof);
		}

		// Balcony ledge on 2-story & 3-story houses
		if (floors >= 2) {
			const ledge = new THREE.Mesh(new THREE.BoxGeometry(w + 0.1, 0.05, d + 0.12), wallTimberMat);
			ledge.position.y = 0.6;
			bldg.add(ledge);
		}

		const cols = w > 1.25 ? 3 : w > 0.85 ? 2 : 1;
		addWindowGrid(bldg, w, h, d, floors, cols);
		outside.add(bldg);
	};

	// Colonial Kalaw Bungalow (wide low-slung wing + wrap veranda + chimney)
	const addBungalow = (
		cx: number,
		cy: number,
		cz: number,
		rotY: number,
		roofIdx: number
	) => {
		const b = new THREE.Group();
		b.position.set(cx, cy, cz);
		b.rotation.y = rotY;

		const mainW = 2.05;
		const mainH = 0.72;
		const mainD = 1.05;
		const body = new THREE.Mesh(new THREE.BoxGeometry(mainW, mainH, mainD), wallCreamMat);
		body.position.y = mainH / 2;
		b.add(body);

		// Side wing
		const wing = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.66, 1.35), wallWarmStoneMat);
		wing.position.set(0.68, 0.33, 0.18);
		b.add(wing);

		// Long hipped roof + chimney
		const roofMat = roofMats[roofIdx % roofMats.length];
		const roof = new THREE.Mesh(new THREE.BoxGeometry(mainW + 0.26, 0.14, mainD + 0.3), roofMat);
		roof.position.y = mainH + 0.07;
		b.add(roof);
		const ridge = new THREE.Mesh(new THREE.ConeGeometry(1.15, 0.45, 4), roofMat);
		ridge.scale.set(1.35, 1, 0.8);
		ridge.rotation.y = Math.PI / 4;
		ridge.position.y = mainH + 0.3;
		b.add(ridge);

		const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.45, 0.16), roofRedMat);
		chimney.position.set(-0.55, mainH + 0.34, -0.15);
		b.add(chimney);

		addWindowGrid(b, mainW, mainH, mainD, 1, 4);
		outside.add(b);
	};

	// Highland Boutique Hotel (3-story main block + side wing + warm glowing lobby canopy)
	const addHotel = (cx: number, cy: number, cz: number, rotY: number) => {
		const hotel = new THREE.Group();
		hotel.position.set(cx, cy, cz);
		hotel.rotation.y = rotY;

		const w = 2.75;
		const h = 1.95;
		const d = 1.25;
		const mainBlock = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallCreamMat);
		mainBlock.position.y = h / 2;
		hotel.add(mainBlock);

		// Timber horizontal floor bands
		for (const by of [0.66, 1.32]) {
			const band = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.06, d + 0.12), wallTimberMat);
			band.position.y = by;
			hotel.add(band);
		}

		// Grand pitched highland roof
		const roofBase = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, 0.14, d + 0.24), roofRedMat);
		roofBase.position.y = h + 0.07;
		hotel.add(roofBase);

		const roofPeak = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.62, 4), roofRedMat);
		roofPeak.scale.set(1.35, 1, 0.72);
		roofPeak.rotation.y = Math.PI / 4;
		roofPeak.position.y = h + 0.42;
		hotel.add(roofPeak);

		// Illuminated entrance canopy
		const canopy = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.45), roofSlateMat);
		canopy.position.set(0, 0.48, d / 2 + 0.2);
		hotel.add(canopy);

		const lobbyGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.34), warmWinMat);
		lobbyGlow.position.set(0, 0.24, d / 2 + 0.015);
		hotel.add(lobbyGlow);

		addWindowGrid(hotel, w, h, d, 3, 5);
		outside.add(hotel);
	};

	// Populate rich multi-tier Kalaw town across the valley slopes
	// 1-story cottages
	const oneStory: Array<[number, number, number, number, number, number, number, number]> = [
		[-5.8, -4.15, -13.2, 0.92, 0.76, 0.22, 0, 0],
		[-3.6, -4.3, -13.6, 0.96, 0.78, 0.25, 1, 1],
		[-1.9, -4.42, -14.1, 0.88, 0.72, -0.15, 2, 0],
		[1.1, -4.52, -14.6, 0.94, 0.76, 0.35, 0, 0],
		[3.4, -4.35, -13.8, 1.0, 0.8, -0.28, 3, 1],
		[5.6, -4.2, -13.4, 0.9, 0.75, 0.18, 2, 2],
		[-6.8, -4.75, -16.4, 0.95, 0.78, -0.2, 1, 0],
		[-4.2, -4.92, -17.1, 0.9, 0.74, 0.14, 0, 1],
		[2.8, -4.9, -16.9, 0.96, 0.76, 0.28, 1, 0],
		[6.1, -4.7, -16.3, 0.92, 0.74, -0.16, 0, 2],
		[-1.5, -5.28, -19.2, 0.94, 0.76, 0.2, 2, 0],
		[1.8, -5.25, -19.5, 0.98, 0.8, -0.24, 0, 1]
	];
	for (const [x, y, z, w, d, r, ri, wi] of oneStory) {
		addTownBuilding(x, y, z, w, d, 1, r, ri, wi);
	}

	// 2-story highland houses
	const twoStory: Array<[number, number, number, number, number, number, number, number]> = [
		[-4.8, -4.45, -14.8, 1.18, 0.88, 0.18, 0, 0],
		[-0.8, -4.62, -15.2, 1.24, 0.92, -0.22, 1, 1],
		[2.3, -4.58, -15.0, 1.16, 0.86, 0.26, 2, 0],
		[4.8, -4.48, -14.9, 1.22, 0.9, -0.18, 0, 2],
		[-5.6, -5.05, -18.0, 1.2, 0.88, 0.12, 3, 0],
		[-2.8, -5.12, -18.3, 1.28, 0.94, -0.15, 1, 1],
		[0.4, -5.18, -18.6, 1.22, 0.9, 0.2, 0, 0],
		[4.4, -5.02, -17.9, 1.18, 0.88, -0.25, 2, 1]
	];
	for (const [x, y, z, w, d, r, ri, wi] of twoStory) {
		addTownBuilding(x, y, z, w, d, 2, r, ri, wi);
	}

	// 3-story town buildings
	const threeStory: Array<[number, number, number, number, number, number, number, number]> = [
		[-2.4, -4.78, -16.2, 1.48, 1.05, 0.16, 3, 0],
		[1.4, -4.85, -16.6, 1.52, 1.08, -0.2, 0, 1],
		[5.2, -4.82, -16.8, 1.44, 1.02, -0.14, 1, 0],
		[-4.0, -5.22, -19.4, 1.5, 1.06, 0.22, 2, 1]
	];
	for (const [x, y, z, w, d, r, ri, wi] of threeStory) {
		addTownBuilding(x, y, z, w, d, 3, r, ri, wi);
	}

	// Colonial Bungalows & Highland Hotels
	addBungalow(-5.2, -4.05, -12.1, 0.32, 0);
	addBungalow(4.6, -4.15, -12.6, -0.35, 1);
	addBungalow(-0.4, -4.85, -16.9, 0.1, 2);
	addHotel(-1.1, -5.08, -18.2, 0.14);
	addHotel(3.3, -5.12, -18.8, -0.18);

	// Animated Winter Snowflakes falling gently outside the window
	const snowCount = 260;
	const snowPositions = new Float32Array(snowCount * 3);
	const snowSeeds = new Float32Array(snowCount * 2); // [fallSpeed, phase]
	for (let i = 0; i < snowCount; i++) {
		snowPositions[i * 3] = (Math.random() - 0.5) * 20;
		snowPositions[i * 3 + 1] = -3.5 + Math.random() * 9.5;
		snowPositions[i * 3 + 2] = -4.9 - Math.random() * 14.5;
		snowSeeds[i * 2] = 0.42 + Math.random() * 0.45;
		snowSeeds[i * 2 + 1] = Math.random() * Math.PI * 2;
	}
	const snowGeo = new THREE.BufferGeometry();
	snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));
	const snowMat = new THREE.PointsMaterial({
		map: snowTex,
		size: 0.11,
		transparent: true,
		opacity: 0.82,
		depthWrite: false,
		fog: false
	});
	const snowPoints = new THREE.Points(snowGeo, snowMat);
	outside.add(snowPoints);

	// Drifting highland fog / valley mist ribbons (thicker for Kalaw Foggy Morning)
	const mistMeshes: Array<{ mesh: ThreeTypes.Mesh; baseX: number; speed: number; range: number }> = [];
	const mistSpecs: Array<[number, number, number, number, number, number, number]> = [
		[-1.2, -1.2, -8.5, 14, 5.2, 0.075, 1.5],
		[1.8, -1.8, -13.5, 18, 6.2, -0.055, 1.9],
		[-0.5, -0.8, -19.0, 24, 7.4, 0.04, 2.4]
	];
	for (const [mx, my, mz, mw, mh, speed, range] of mistSpecs) {
		const m = new THREE.Mesh(
			new THREE.PlaneGeometry(mw, mh),
			new THREE.MeshBasicMaterial({
				map: mistTex,
				transparent: true,
				opacity: 0.84,
				depthWrite: false,
				fog: false
			})
		);
		m.position.set(mx, my, mz);
		outside.add(m);
		mistMeshes.push({ mesh: m, baseX: mx, speed, range });
	}

	group.add(outside);

	// -------------------------------------------------------------------------
	// 6. Baseboards along all 4 walls (skipping door opening on South wall)
	// -------------------------------------------------------------------------
	const baseH = 0.11;
	const baseD = 0.03;
	const addBaseboard = (w: number, x: number, z: number, rotY = 0) => {
		const b = new THREE.Mesh(new THREE.BoxGeometry(w, baseH, baseD), frameWoodMat);
		b.position.set(x, baseH / 2, z);
		b.rotation.y = rotY;
		group.add(b);
	};
	addBaseboard(ROOM_W, 0, -ROOM_D / 2 + baseD / 2);
	addBaseboard(southLeftW, -ROOM_W / 2 + southLeftW / 2, ROOM_D / 2 - baseD / 2);
	addBaseboard(southRightW, doorRightX + southRightW / 2, ROOM_D / 2 - baseD / 2);
	addBaseboard(ROOM_D, -ROOM_W / 2 + baseD / 2, 0, Math.PI / 2);
	addBaseboard(ROOM_D, ROOM_W / 2 - baseD / 2, 0, Math.PI / 2);

	// -------------------------------------------------------------------------
	// 7. Ceiling Pendant Lamp
	// -------------------------------------------------------------------------
	const pendantGroup = new THREE.Group();
	pendantGroup.position.set(0, ROOM_H, 0.25);

	const cord = new THREE.Mesh(
		new THREE.CylinderGeometry(0.008, 0.008, 0.65, 8),
		new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.7 })
	);
	cord.position.y = -0.325;
	pendantGroup.add(cord);

	const shade = new THREE.Mesh(
		new THREE.ConeGeometry(0.32, 0.22, 24, 1, true),
		new THREE.MeshStandardMaterial({
			color: 0x3a322b,
			roughness: 0.55,
			metalness: 0.25,
			side: THREE.DoubleSide
		})
	);
	shade.position.y = -0.68;
	pendantGroup.add(shade);

	const bulb = new THREE.Mesh(
		new THREE.SphereGeometry(0.055, 14, 12),
		new THREE.MeshBasicMaterial({ color: 0xffe4b3 })
	);
	bulb.position.y = -0.74;
	pendantGroup.add(bulb);
	group.add(pendantGroup);

	// -------------------------------------------------------------------------
	// 8. Cozy Warm Lamp-Lit Interior + Cool Foggy Kalaw Morning Window Light
	// -------------------------------------------------------------------------
	// Low ambient fill so the room feels intimate, moody, and lamp-lit
	const hemi = new THREE.HemisphereLight(0xd9e3ec, 0x4b3826, 0.46);
	group.add(hemi);

	// Soft cool-misty Kalaw morning daylight entering from the North window
	const morningWindowLight = new THREE.DirectionalLight(0xdce6f0, 0.58);
	morningWindowLight.position.set(-1.2, 4.0, -7.2);
	morningWindowLight.target.position.set(0.4, 0.8, 1.2);
	group.add(morningWindowLight);
	group.add(morningWindowLight.target);

	// Cozy warm amber glow from the center ceiling pendant lamp
	const pendantLight = new THREE.PointLight(0xffb866, 1.35, 11.5, 1.65);
	pendantLight.position.set(0, 2.52, 0.25);
	group.add(pendantLight);

	// Warm accent lamp pool over the East worktable
	const deskWarmLight = new THREE.PointLight(0xffbe73, 0.72, 6.5, 1.8);
	deskWarmLight.position.set(3.9, 1.75, -0.5);
	group.add(deskWarmLight);

	// Subtle real-time animation for drifting Kalaw fog, curtain breeze, rising tea steam & falling winter snow
	let lastElapsed = 0;
	const updateEnvironment = (elapsedSec: number) => {
		const dt = Math.min(0.05, Math.max(0.001, elapsedSec - lastElapsed));
		lastElapsed = elapsedSec;

		for (const item of mistMeshes) {
			item.mesh.position.x = item.baseX + Math.sin(elapsedSec * item.speed) * item.range;
		}
		for (const c of animatedCurtains) {
			const base = (c.userData.baseRotY as number) ?? 0;
			const side = (c.userData.side as number) ?? 1;
			c.rotation.y = base + Math.sin(elapsedSec * 0.75 + side) * 0.045;
		}
		for (const s of steamWisps) {
			const cycle = (elapsedSec * 0.35 + s.phase / (Math.PI * 2)) % 1;
			s.mesh.position.y = s.baseY + cycle * 0.16;
			s.mesh.position.x = Math.sin(elapsedSec * 1.4 + s.phase) * 0.018;
			const mat = s.mesh.material as ThreeTypes.MeshBasicMaterial;
			mat.opacity = Math.sin(cycle * Math.PI) * 0.38;
		}

		// Gently falling winter snowflakes outside the window
		const posAttr = snowGeo.getAttribute('position') as ThreeTypes.BufferAttribute;
		const arr = posAttr.array as Float32Array;
		for (let i = 0; i < snowCount; i++) {
			const speed = snowSeeds[i * 2];
			const phase = snowSeeds[i * 2 + 1];
			arr[i * 3] += Math.sin(elapsedSec * 0.8 + phase) * 0.18 * dt;
			arr[i * 3 + 1] -= speed * dt;
			if (arr[i * 3 + 1] < -3.6) {
				arr[i * 3 + 1] = 6.0;
				arr[i * 3] = (Math.random() - 0.5) * 20;
			}
		}
		posAttr.needsUpdate = true;
	};

	// Merge static room & Kalaw town meshes that share a material to minimize draw calls
	mergeStaticMeshes(THREE, group, [
		floorMesh,
		balconyTarget,
		vistaBackdrop,
		snowPoints,
		...animatedCurtains,
		...steamWisps.map((s) => s.mesh),
		...mistMeshes.map((m) => m.mesh)
	]);

	return { group, floorMesh, balconyTarget, updateEnvironment };
}
