import type * as ThreeTypes from 'three';
import {
	createBuildingWallTexture,
	createFabricWeaveTexture,
	createFurnitureWoodTexture,
	createHillsideTerrainTexture,
	createKalawMountainsTexture,
	createMistTexture,
	createPineFoliageTexture,
	createPlasterBumpTexture,
	createPlasterWallTexture,
	createRoofTileTexture,
	createSnowflakeTexture,
	createSteamTexture,
	createUniversePortalTexture,
	createWoodFloorBumpTexture,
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

export type LightSwitchType = 'pendant' | 'cove';

export interface BuiltRoom {
	group: ThreeTypes.Group;
	floorMesh: ThreeTypes.Mesh;
	balconyTarget: ThreeTypes.Mesh;
	doorTarget: ThreeTypes.Mesh;
	portalTarget: ThreeTypes.Mesh;
	switchTargets: ThreeTypes.Mesh[];
	toggleLightSwitch: (type: LightSwitchType) => boolean;
	toggleDoorPortal: () => boolean;
	isPortalOpen: () => boolean;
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
	const floorBumpTex = createWoodFloorBumpTexture(THREE, maxAniso);
	const wallTex = createPlasterWallTexture(THREE);
	const wallBumpTex = createPlasterBumpTexture(THREE);
	const furnitureWoodTex = createFurnitureWoodTexture(THREE);
	const curtainWeaveTex = createFabricWeaveTexture(THREE, 10);
	const mountainsTex = createKalawMountainsTexture(THREE);
	const mistTex = createMistTexture(THREE);
	const steamTex = createSteamTexture(THREE);
	const snowTex = createSnowflakeTexture(THREE);

	// 1. Floor (richer darker teak with plank seam & grain bump relief for warm lamp sheen)
	const floorMat = new THREE.MeshStandardMaterial({
		map: floorTex,
		bumpMap: floorBumpTex,
		bumpScale: 0.018,
		color: 0xc2ab94,
		roughness: 0.68,
		metalness: 0.05
	});
	const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), floorMat);
	floorMesh.rotation.x = -Math.PI / 2;
	floorMesh.name = 'StudioFloor';
	group.add(floorMesh);

	// 2. Main Ceiling (recessed upper plaster ceiling above the floating drop-ceiling cove)
	const ceilingMat = new THREE.MeshStandardMaterial({
		map: wallTex,
		bumpMap: wallBumpTex,
		bumpScale: 0.008,
		color: 0xbcb2a4,
		roughness: 0.95,
		metalness: 0
	});
	const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(ROOM_W, ROOM_D), ceilingMat);
	ceiling.rotation.x = Math.PI / 2;
	ceiling.position.y = ROOM_H;
	group.add(ceiling);

	// 2b. Floating Dropped Square Ceiling Tray with Recessed White Cove Lighting (all ON)
	const coveInset = 0.58; // architectural gap from all 4 walls
	const dropW = ROOM_W - coveInset * 2;
	const dropD = ROOM_D - coveInset * 2;
	const dropThick = 0.11;
	const dropBottomY = ROOM_H - 0.21;
	const dropCenterY = dropBottomY + dropThick / 2;

	const dropCeilingMat = new THREE.MeshStandardMaterial({
		map: wallTex,
		bumpMap: wallBumpTex,
		bumpScale: 0.006,
		color: 0xafa699,
		roughness: 0.94,
		metalness: 0
	});
	const dropCeiling = new THREE.Mesh(new THREE.BoxGeometry(dropW, dropThick, dropD), dropCeilingMat);
	dropCeiling.position.set(0, dropCenterY, 0);
	group.add(dropCeiling);

	// Soft white LED cove light strips tucked along all 4 perimeter edges of the dropped ceiling
	const coveStripMat = new THREE.MeshBasicMaterial({ color: 0xf4f7ff });
	const stripY = dropBottomY + dropThick - 0.012;
	const stripH = 0.022;
	const stripDepth = 0.024;

	const northCoveStrip = new THREE.Mesh(new THREE.BoxGeometry(dropW - 0.08, stripH, stripDepth), coveStripMat);
	northCoveStrip.position.set(0, stripY, -dropD / 2 - stripDepth / 2 + 0.004);
	group.add(northCoveStrip);

	const southCoveStrip = new THREE.Mesh(new THREE.BoxGeometry(dropW - 0.08, stripH, stripDepth), coveStripMat);
	southCoveStrip.position.set(0, stripY, dropD / 2 + stripDepth / 2 - 0.004);
	group.add(southCoveStrip);

	const westCoveStrip = new THREE.Mesh(new THREE.BoxGeometry(stripDepth, stripH, dropD - 0.08), coveStripMat);
	westCoveStrip.position.set(-dropW / 2 - stripDepth / 2 + 0.004, stripY, 0);
	group.add(westCoveStrip);

	const eastCoveStrip = new THREE.Mesh(new THREE.BoxGeometry(stripDepth, stripH, dropD - 0.08), coveStripMat);
	eastCoveStrip.position.set(dropW / 2 + stripDepth / 2 - 0.004, stripY, 0);
	group.add(eastCoveStrip);

	// Soft indirect white cove wash lights tucked inside the 4 perimeter ceiling gaps (all ON, not too bright)
	const coveLightY = ROOM_H - 0.08;
	const coveLightPositions: Array<[number, number]> = [
		[0, -ROOM_D / 2 + coveInset * 0.48], // North perimeter cove
		[0, ROOM_D / 2 - coveInset * 0.48], // South perimeter cove
		[-ROOM_W / 2 + coveInset * 0.48, 0], // West perimeter cove
		[ROOM_W / 2 - coveInset * 0.48, 0] // East perimeter cove
	];
	const coveLights: ThreeTypes.PointLight[] = [];
	const COVE_LIGHT_INTENSITY = 0.58;
	for (const [cx, cz] of coveLightPositions) {
		const coveLight = new THREE.PointLight(0xf2f6ff, COVE_LIGHT_INTENSITY, 6.2, 1.85);
		coveLight.position.set(cx, coveLightY, cz);
		group.add(coveLight);
		coveLights.push(coveLight);
	}

	// 3. Walls (Venetian limewash plaster with subtle trowel bump relief)
	const wallMat = new THREE.MeshStandardMaterial({
		map: wallTex,
		bumpMap: wallBumpTex,
		bumpScale: 0.014,
		color: 0xd0c6b8,
		roughness: 0.9,
		metalness: 0
	});

	const frameWoodMat = new THREE.MeshStandardMaterial({
		map: furnitureWoodTex,
		bumpMap: furnitureWoodTex,
		bumpScale: 0.008,
		color: 0x6b4b32,
		roughness: 0.62,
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

	// Hinged wooden door leaf — starts slightly ajar (~22°), swings slowly open (~84°) when clicked
	// to reveal a swirling cosmic universe portal leading to the 3D Gallery Hallway!
	const DOOR_CLOSED_ANGLE = 0.38;
	const DOOR_OPEN_ANGLE = 1.46;
	let doorPortalOpen = false;
	let doorCurrentAngle = DOOR_CLOSED_ANGLE;

	const doorPivot = new THREE.Group();
	doorPivot.position.set(doorW / 2 - 0.02, 0, 0.01);
	doorPivot.rotation.y = DOOR_CLOSED_ANGLE;

	const doorWoodMat = new THREE.MeshStandardMaterial({
		map: furnitureWoodTex,
		bumpMap: furnitureWoodTex,
		bumpScale: 0.01,
		color: 0x7d5535,
		roughness: 0.64,
		metalness: 0.05
	});
	const doorPanelMat = new THREE.MeshStandardMaterial({
		map: furnitureWoodTex,
		bumpMap: furnitureWoodTex,
		bumpScale: 0.008,
		color: 0x69452a,
		roughness: 0.7,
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
	const doorPanels: ThreeTypes.Mesh[] = [];
	for (const py of [0.58, 1.54]) {
		const panel = new THREE.Mesh(new THREE.BoxGeometry(doorW * 0.68, 0.68, 0.054), doorPanelMat);
		panel.position.set(-(doorW - 0.03) / 2, py, 0);
		doorPivot.add(panel);
		doorPanels.push(panel);
	}

	// Brass doorknob, backplate & keyhole lock
	const knobPlate = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.145, 0.055), brassMat);
	knobPlate.position.set(-doorW + 0.14, 1.02, 0);
	doorPivot.add(knobPlate);

	const knob = new THREE.Mesh(new THREE.SphereGeometry(0.028, 14, 12), brassMat);
	knob.position.set(-doorW + 0.14, 1.04, -0.052);
	doorPivot.add(knob);

	const keyhole = new THREE.Mesh(
		new THREE.CircleGeometry(0.006, 10),
		new THREE.MeshBasicMaterial({ color: 0x161210 })
	);
	keyhole.rotation.y = Math.PI;
	keyhole.position.set(-doorW + 0.14, 0.975, -0.029);
	doorPivot.add(keyhole);

	// Interactive click/tap hit target covering the door leaf & brass lock/handle
	const doorTarget = new THREE.Mesh(
		new THREE.PlaneGeometry(doorW, doorH),
		new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
	);
	doorTarget.position.set(-(doorW - 0.03) / 2, doorH / 2, -0.06);
	doorPivot.add(doorTarget);

	doorAlcove.add(doorPivot);

	// Swirling Interdimensional Universe Gate tucked inside the doorway behind the opening door
	const portalTex = createUniversePortalTexture(THREE);
	const portalBackMat = new THREE.MeshBasicMaterial({
		map: portalTex,
		transparent: true,
		opacity: 0.08,
		side: THREE.DoubleSide
	});
	const portalBackMesh = new THREE.Mesh(new THREE.PlaneGeometry(doorW + 0.06, doorH + 0.04), portalBackMat);
	portalBackMesh.rotation.y = Math.PI;
	portalBackMesh.position.set(0, doorH / 2, 0.48);
	doorAlcove.add(portalBackMesh);

	const portalVortexMat = new THREE.MeshBasicMaterial({
		map: portalTex,
		transparent: true,
		opacity: 0,
		blending: THREE.AdditiveBlending,
		depthWrite: false,
		side: THREE.DoubleSide
	});
	const portalVortexMesh = new THREE.Mesh(new THREE.CircleGeometry(doorW * 0.92, 32), portalVortexMat);
	portalVortexMesh.rotation.y = Math.PI;
	portalVortexMesh.position.set(0, doorH * 0.52, 0.34);
	doorAlcove.add(portalVortexMesh);

	// Luminous golden-violet portal event-horizon inner rim
	const portalRimMat = new THREE.MeshBasicMaterial({
		color: 0xfab304,
		transparent: true,
		opacity: 0,
		depthWrite: false
	});
	const portalRimTop = new THREE.Mesh(new THREE.BoxGeometry(doorW, 0.022, 0.022), portalRimMat);
	portalRimTop.position.set(0, doorH - 0.01, 0.08);
	doorAlcove.add(portalRimTop);
	const portalRimLeft = new THREE.Mesh(new THREE.BoxGeometry(0.022, doorH, 0.022), portalRimMat);
	portalRimLeft.position.set(-doorW / 2 + 0.01, doorH / 2, 0.08);
	doorAlcove.add(portalRimLeft);
	const portalRimRight = new THREE.Mesh(new THREE.BoxGeometry(0.022, doorH, 0.022), portalRimMat);
	portalRimRight.position.set(doorW / 2 - 0.01, doorH / 2, 0.08);
	doorAlcove.add(portalRimRight);

	// Clickable portal gateway hit plane (active once door is open -> redirects to Hallway!)
	const portalTarget = new THREE.Mesh(
		new THREE.PlaneGeometry(doorW - 0.06, doorH - 0.06),
		new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
	);
	portalTarget.rotation.y = Math.PI;
	portalTarget.position.set(0, doorH / 2, 0.14);
	doorAlcove.add(portalTarget);

	// Subtle warm hallway light glow -> blooms into a cosmic indigo-gold portal light when opened
	const doorGlow = new THREE.PointLight(0xffcf88, 0.45, 4.6, 1.7);
	doorGlow.position.set(-0.18, 1.4, 0.25);
	doorAlcove.add(doorGlow);

	const toggleDoorPortal = (): boolean => {
		doorPortalOpen = !doorPortalOpen;
		return doorPortalOpen;
	};
	const isPortalOpen = (): boolean => doorPortalOpen && doorCurrentAngle > 0.72;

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

	// Modern dual-track sliding window (right sash fully open, left sash half open)
	const glassMat = new THREE.MeshStandardMaterial({
		color: 0xf4f8fa,
		transparent: true,
		opacity: 0.16,
		roughness: 0.08,
		metalness: 0.15,
		side: THREE.DoubleSide
	});
	const trackMetalMat = new THREE.MeshStandardMaterial({
		color: 0x26211d,
		roughness: 0.42,
		metalness: 0.45
	});
	const handleMat = new THREE.MeshStandardMaterial({
		color: 0xc9a15a,
		roughness: 0.32,
		metalness: 0.78
	});

	// Top & bottom 3-track aluminum sliding rails spanning the window opening
	const innerTrackZ = wz + 0.038;
	const midTrackZ = wz;
	const outerTrackZ = wz - 0.038;
	for (const ty of [winBottom + 0.044, winTop - 0.044]) {
		for (const tz of [innerTrackZ, midTrackZ, outerTrackZ]) {
			const rail = new THREE.Mesh(new THREE.BoxGeometry(winW - 0.04, 0.016, 0.018), trackMetalMat);
			rail.position.set(0, ty, tz);
			group.add(rail);
		}
	}

	const sashW = (winW - 0.08) / 3; // 3-panel sliding bay (~1.17m each)
	const sashH = winH - 0.1;

	const buildSlidingSash = (
		centerX: number,
		trackZ: number,
		handleSide?: -1 | 1
	) => {
		const sash = new THREE.Group();
		sash.position.set(centerX, winCenterY, trackZ);

		const barThick = 0.038;
		const barDepth = 0.032;
		// Sleek perimeter sliding sash frame
		const topBar = new THREE.Mesh(new THREE.BoxGeometry(sashW, barThick, barDepth), trackMetalMat);
		topBar.position.set(0, sashH / 2 - barThick / 2, 0);
		sash.add(topBar);

		const botBar = new THREE.Mesh(new THREE.BoxGeometry(sashW, barThick, barDepth), trackMetalMat);
		botBar.position.set(0, -sashH / 2 + barThick / 2, 0);
		sash.add(botBar);

		const leftStile = new THREE.Mesh(new THREE.BoxGeometry(barThick, sashH, barDepth), trackMetalMat);
		leftStile.position.set(-sashW / 2 + barThick / 2, 0, 0);
		sash.add(leftStile);

		const rightStile = new THREE.Mesh(new THREE.BoxGeometry(barThick, sashH, barDepth), trackMetalMat);
		rightStile.position.set(sashW / 2 - barThick / 2, 0, 0);
		sash.add(rightStile);

		// Clean glass pane
		const pane = new THREE.Mesh(
			new THREE.PlaneGeometry(sashW - barThick * 1.8, sashH - barThick * 1.8),
			glassMat
		);
		sash.add(pane);

		// Slim vertical pull handle on sliding sashes
		if (handleSide) {
			const pull = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.16, 0.024), handleMat);
			pull.position.set(handleSide * (sashW / 2 - 0.032), -0.06, 0.022);
			sash.add(pull);
		}

		group.add(sash);
	};

	// 1. Center fixed glass panel (outer track)
	buildSlidingSash(0, outerTrackZ);
	// 2. Right sliding sash — slid ALL THE WAY OPEN onto middle track behind center panel
	buildSlidingSash(0.05, midTrackZ, 1);
	// 3. Left sliding sash — slid ALL THE WAY OPEN onto inner track in front of center panel
	buildSlidingSash(-0.05, innerTrackZ, -1);

	// Parted sheer linen curtains with smooth pleated folds, natural drape curve & rod rings
	const curtainMat = new THREE.MeshStandardMaterial({
		color: 0xfbf4e8,
		bumpMap: curtainWeaveTex,
		bumpScale: 0.008,
		roughness: 0.88,
		metalness: 0.02,
		transparent: true,
		opacity: 0.78,
		side: THREE.DoubleSide
	});
	const rodMetalMat = new THREE.MeshStandardMaterial({
		color: 0x2f2822,
		roughness: 0.38,
		metalness: 0.68
	});
	const curtainRodY = winTop + 0.16;
	const curtainRodZ = -ROOM_D / 2 + 0.12;
	const curtainRod = new THREE.Mesh(
		new THREE.CylinderGeometry(0.015, 0.015, winW + 1.05, 12),
		rodMetalMat
	);
	curtainRod.rotation.z = Math.PI / 2;
	curtainRod.position.set(0, curtainRodY, curtainRodZ);
	group.add(curtainRod);

	// Decorative rod finials & wall brackets
	for (const side of [-1, 1] as const) {
		const finial = new THREE.Mesh(new THREE.SphereGeometry(0.028, 12, 10), rodMetalMat);
		finial.position.set(side * (winW / 2 + 0.54), curtainRodY, curtainRodZ);
		group.add(finial);
	}

	const createPleatedCurtainGeo = (w: number, h: number, side: -1 | 1) => {
		const geo = new THREE.PlaneGeometry(w, h, 24, 16);
		const pos = geo.attributes.position;
		for (let i = 0; i < pos.count; i++) {
			const x = pos.getX(i);
			const y = pos.getY(i);
			// Normalized u across width (0 = outer wall edge, 1 = inner window edge)
			const u = side === -1 ? (x + w / 2) / w : (w / 2 - x) / w;
			// Normalized v from top rod (0) to bottom hem (1)
			const v = (h / 2 - y) / h;

			// Soft gathered S-pleats (5.5 smooth waves across the fabric, slightly looser at bottom)
			const pleatDepth = (0.048 - v * 0.012) * (0.7 + 0.3 * Math.sin(u * Math.PI));
			const pleatZ = Math.sin(u * Math.PI * 11) * pleatDepth;

			// Gentle organic inward curve / tieback drape toward the outer wall + soft breeze billow
			const drapePull = Math.sin(v * Math.PI) * 0.11 * u;
			const curvedX = x + side * drapePull;
			const billowZ = Math.sin(v * Math.PI) * (0.05 + 0.04 * u);

			pos.setXYZ(i, curvedX, y, pleatZ + billowZ);
		}
		pos.needsUpdate = true;
		geo.computeVertexNormals();
		return geo;
	};

	const animatedCurtains: ThreeTypes.Mesh[] = [];
	const curtainW = 0.88;
	const curtainH = winH + 0.68;
	const ringGeo = new THREE.TorusGeometry(0.022, 0.004, 8, 14);

	for (const side of [-1, 1] as const) {
		const cx = side * (winW / 2 + 0.14);
		const curtain = new THREE.Mesh(
			createPleatedCurtainGeo(curtainW, curtainH, side),
			curtainMat
		);
		curtain.position.set(cx, curtainRodY - curtainH / 2 - 0.02, curtainRodZ);
		curtain.rotation.y = side * -0.14;
		curtain.userData.baseRotY = curtain.rotation.y;
		curtain.userData.side = side;
		group.add(curtain);
		animatedCurtains.push(curtain);

		// Curtain rings along the rod
		for (let r = 0; r < 6; r++) {
			const rx = cx - curtainW / 2 + 0.06 + (r / 5) * (curtainW - 0.12);
			const ring = new THREE.Mesh(ringGeo, rodMetalMat);
			ring.rotation.y = Math.PI / 2;
			ring.position.set(rx, curtainRodY, curtainRodZ);
			group.add(ring);
		}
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

	// Full 360° seamless panoramic Kalaw Shan highland mountain range & sky backdrop (zero left/right/top gaps!)
	const vistaGeo = new THREE.CylinderGeometry(36, 36, 46, 64, 1, true);
	const vistaMat = new THREE.MeshBasicMaterial({
		map: mountainsTex,
		side: THREE.BackSide,
		fog: false
	});
	const vistaBackdrop = new THREE.Mesh(vistaGeo, vistaMat);
	vistaBackdrop.position.set(0, 3.5, -2.5);
	outside.add(vistaBackdrop);

	// Matching overcast sky ceiling cap so looking steeply upward through the window never shows a seam
	const skyCap = new THREE.Mesh(
		new THREE.CircleGeometry(37, 32),
		new THREE.MeshBasicMaterial({ color: 0x7c92a4, side: THREE.DoubleSide, fog: false })
	);
	skyCap.rotation.x = Math.PI / 2;
	skyCap.position.set(0, 26, -2.5);
	outside.add(skyCap);

	// Wide sloped hillside terrain descending down into the misty valley below (no side gaps!)
	const hillsideTex = createHillsideTerrainTexture(THREE, maxAniso);
	const hillMat = new THREE.MeshStandardMaterial({
		map: hillsideTex,
		roughness: 0.94,
		metalness: 0
	});
	const valleyFloor = new THREE.Mesh(new THREE.PlaneGeometry(88, 46), hillMat);
	valleyFloor.rotation.x = -Math.PI / 2 + 0.22; // slopes down away from the house
	valleyFloor.position.set(0, -4.6, -18.5);
	outside.add(valleyFloor);

	// Detailed Kalaw Highland Pine Trees with layered frost-dusted needle texture & 5 organic branch tiers
	const pineFoliageTex = createPineFoliageTexture(THREE);
	const pineTrunkMat = new THREE.MeshStandardMaterial({
		map: furnitureWoodTex,
		color: 0x4c3726,
		roughness: 0.92
	});
	const pineLeafMatA = new THREE.MeshStandardMaterial({
		map: pineFoliageTex,
		bumpMap: pineFoliageTex,
		bumpScale: 0.04,
		color: 0xd0dfd2,
		roughness: 0.9
	});
	const pineLeafMatB = new THREE.MeshStandardMaterial({
		map: pineFoliageTex,
		bumpMap: pineFoliageTex,
		bumpScale: 0.04,
		color: 0xb9ceb9,
		roughness: 0.9
	});

	const addPineTree = (px: number, py: number, pz: number, scale: number, alt: boolean) => {
		const tree = new THREE.Group();
		tree.position.set(px, py, pz);
		tree.scale.setScalar(scale);

		const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.14, 1.35, 8), pineTrunkMat);
		trunk.position.y = 0.675;
		tree.add(trunk);

		const mat = alt ? pineLeafMatA : pineLeafMatB;
		const tiers: Array<[number, number, number]> = [
			[1.15, 1.15, 1.05],
			[0.98, 1.1, 1.58],
			[0.78, 1.02, 2.08],
			[0.56, 0.92, 2.55],
			[0.34, 0.78, 2.98]
		];
		for (let t = 0; t < tiers.length; t++) {
			const [r, h, y] = tiers[t];
			const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 11), mat);
			cone.position.y = y;
			cone.rotation.y = t * 0.55;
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
	// Kalaw Valley Town: textured 1-story cottages, 2-story & 3-story apartments,
	// colonial bungalows, and highland hotels nestled in the winter valley
	// -------------------------------------------------------------------------
	const wallCreamTex = createBuildingWallTexture(THREE, '#e4dacd', '#6e523a');
	const wallStoneTex = createBuildingWallTexture(THREE, '#d5c7b4', '#5c4635');
	const wallTimberTex = createBuildingWallTexture(THREE, '#7c5b40', '#483220');
	const roofRedTex = createRoofTileTexture(THREE, '#984734');
	const roofTealTex = createRoofTileTexture(THREE, '#42615f');
	const roofOchreTex = createRoofTileTexture(THREE, '#a8743c');
	const roofSlateTex = createRoofTileTexture(THREE, '#464e58');

	const wallCreamMat = new THREE.MeshStandardMaterial({
		map: wallCreamTex,
		bumpMap: wallCreamTex,
		bumpScale: 0.015,
		roughness: 0.9
	});
	const wallWarmStoneMat = new THREE.MeshStandardMaterial({
		map: wallStoneTex,
		bumpMap: wallStoneTex,
		bumpScale: 0.018,
		roughness: 0.9
	});
	const wallTimberMat = new THREE.MeshStandardMaterial({
		map: wallTimberTex,
		bumpMap: wallTimberTex,
		bumpScale: 0.02,
		roughness: 0.88
	});
	const roofRedMat = new THREE.MeshStandardMaterial({
		map: roofRedTex,
		bumpMap: roofRedTex,
		bumpScale: 0.025,
		roughness: 0.84
	});
	const roofTealMat = new THREE.MeshStandardMaterial({
		map: roofTealTex,
		bumpMap: roofTealTex,
		bumpScale: 0.025,
		roughness: 0.84
	});
	const roofOchreMat = new THREE.MeshStandardMaterial({
		map: roofOchreTex,
		bumpMap: roofOchreTex,
		bumpScale: 0.025,
		roughness: 0.84
	});
	const roofSlateMat = new THREE.MeshStandardMaterial({
		map: roofSlateTex,
		bumpMap: roofSlateTex,
		bumpScale: 0.025,
		roughness: 0.84
	});
	const winFrameMat = new THREE.MeshStandardMaterial({ color: 0x352920, roughness: 0.75 });
	const warmWinMat = new THREE.MeshBasicMaterial({ color: 0xffd57a });
	const softWinMat = new THREE.MeshBasicMaterial({ color: 0xffe4a8 });
	const darkWinMat = new THREE.MeshStandardMaterial({ color: 0x26323c, roughness: 0.35, metalness: 0.2 });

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
				// Recessed dark timber window frame around each pane
				const frame = new THREE.Mesh(
					new THREE.PlaneGeometry(winW + 0.04, winH + 0.04),
					winFrameMat
				);
				frame.position.set(wx, wy, d / 2 + 0.008);
				parent.add(frame);

				// Mix of warm lit rooms and natural unlit morning glass panes
				const mat = (f * 3 + c) % 4 === 1 ? darkWinMat : (f + c) % 3 === 0 ? softWinMat : warmWinMat;
				const pane = new THREE.Mesh(new THREE.PlaneGeometry(winW, winH), mat);
				pane.position.set(wx, wy, d / 2 + 0.013);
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
	// 7. Ceiling Pendant Lamp (mounted to the floating drop ceiling; casts light DOWNWARD only)
	// -------------------------------------------------------------------------
	const pendantGroup = new THREE.Group();
	pendantGroup.position.set(0, dropBottomY, 0.25);

	const canopy = new THREE.Mesh(
		new THREE.CylinderGeometry(0.055, 0.065, 0.025, 16),
		new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.6, metalness: 0.2 })
	);
	canopy.position.y = -0.012;
	pendantGroup.add(canopy);

	const cord = new THREE.Mesh(
		new THREE.CylinderGeometry(0.008, 0.008, 0.46, 8),
		new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.7 })
	);
	cord.position.y = -0.23;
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
	shade.position.y = -0.49;
	pendantGroup.add(shade);

	const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe4b3 });
	const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), bulbMat);
	bulb.position.y = -0.55;
	pendantGroup.add(bulb);
	group.add(pendantGroup);

	// -------------------------------------------------------------------------
	// 7b. Interactive Modern Rounded-Square Wall Light Switches beside the South Door
	//     Upper switch: middle ceiling pendant bulb
	//     Lower switch: all 4 square drop-ceiling white cove lights
	// -------------------------------------------------------------------------
	const makeRoundedRectShape = (w: number, h: number, r: number) => {
		const shape = new THREE.Shape();
		const hw = w / 2;
		const hh = h / 2;
		const cr = Math.min(r, hw, hh);
		shape.moveTo(-hw + cr, -hh);
		shape.lineTo(hw - cr, -hh);
		shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
		shape.lineTo(hw, hh - cr);
		shape.quadraticCurveTo(hw, hh, hw - cr, hh);
		shape.lineTo(-hw + cr, hh);
		shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
		shape.lineTo(-hw, -hh + cr);
		shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
		return shape;
	};

	const switchPlateGroup = new THREE.Group();
	switchPlateGroup.position.set(doorLeftX - 0.19, 1.42, ROOM_D / 2 - 0.006);
	switchPlateGroup.rotation.y = Math.PI; // face into room (-Z)

	const outerHousingGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(0.094, 0.094, 0.022), {
		depth: 0.006,
		bevelEnabled: true,
		bevelThickness: 0.003,
		bevelSize: 0.003,
		bevelSegments: 4
	});
	const recessGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(0.078, 0.078, 0.018), {
		depth: 0.003,
		bevelEnabled: false
	});
	const rockerGeo = new THREE.ExtrudeGeometry(makeRoundedRectShape(0.07, 0.07, 0.016), {
		depth: 0.012,
		bevelEnabled: true,
		bevelThickness: 0.004,
		bevelSize: 0.0035,
		bevelSegments: 4
	});

	const outerHousingMat = new THREE.MeshStandardMaterial({
		color: 0xdce0e6,
		roughness: 0.36,
		metalness: 0.06
	});
	const recessMat = new THREE.MeshStandardMaterial({
		color: 0xaab0ba,
		roughness: 0.6,
		metalness: 0.04
	});
	const rockerMat = new THREE.MeshStandardMaterial({
		color: 0xedeff3,
		roughness: 0.28,
		metalness: 0.05
	});
	const oSymbolMat = new THREE.MeshBasicMaterial({ color: 0x7b8390 });

	const makeModernWallSwitch = (yOffset: number, switchType: LightSwitchType) => {
		const unit = new THREE.Group();
		unit.position.set(0, yOffset, 0);

		const housing = new THREE.Mesh(outerHousingGeo, outerHousingMat);
		unit.add(housing);

		const recess = new THREE.Mesh(recessGeo, recessMat);
		recess.position.z = 0.0065;
		unit.add(recess);

		// Pivot group so paddle + green I-bar LED + O ring tilt together as one physical rocker
		const rockerPivot = new THREE.Group();
		rockerPivot.position.set(0, 0, 0.008);
		rockerPivot.rotation.x = 0.14; // tilted ON by default (bottom pushed out, top pressed in)

		const rocker = new THREE.Mesh(rockerGeo, rockerMat);
		rockerPivot.add(rocker);

		// Vertical glowing emerald-green pill LED ("I") at upper center of rocker
		const ledMat = new THREE.MeshBasicMaterial({ color: 0x22e55a });
		const ledBar = new THREE.Mesh(new THREE.PlaneGeometry(0.0038, 0.0155), ledMat);
		ledBar.position.set(0, 0.016, 0.0165);
		rockerPivot.add(ledBar);

		const ledGlowMat = new THREE.MeshBasicMaterial({
			color: 0x22e55a,
			transparent: true,
			opacity: 0.28,
			depthWrite: false
		});
		const ledGlow = new THREE.Mesh(new THREE.CircleGeometry(0.011, 16), ledGlowMat);
		ledGlow.position.set(0, 0.016, 0.0163);
		rockerPivot.add(ledGlow);

		// Subtle recessed "O" circle symbol at lower center of rocker
		const oRing = new THREE.Mesh(new THREE.RingGeometry(0.0054, 0.0072, 24), oSymbolMat);
		oRing.position.set(0, -0.016, 0.0165);
		rockerPivot.add(oRing);

		unit.add(rockerPivot);

		// Generous invisible click/tap hit pad
		const hitPad = new THREE.Mesh(
			new THREE.PlaneGeometry(0.125, 0.105),
			new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
		);
		hitPad.position.set(0, 0, 0.03);
		hitPad.userData.switchType = switchType;
		unit.add(hitPad);

		switchPlateGroup.add(unit);
		return { housing, recess, rockerPivot, rocker, ledBar, ledMat, ledGlow, ledGlowMat, oRing, hitPad };
	};

	const upperSwitch = makeModernWallSwitch(0.058, 'pendant');
	const lowerSwitch = makeModernWallSwitch(-0.058, 'cove');
	group.add(switchPlateGroup);

	const switchTargets: ThreeTypes.Mesh[] = [upperSwitch.hitPad, lowerSwitch.hitPad];
	let pendantOn = true;
	let coveOn = true;

	// -------------------------------------------------------------------------
	// 8. Cozy Warm Lamp-Lit Interior + Cool Foggy Kalaw Morning Window Light
	// -------------------------------------------------------------------------
	// Low ambient fill so the room feels intimate, moody, and lamp-lit
	const hemi = new THREE.HemisphereLight(0xd9e3ec, 0x4b3826, 0.44);
	group.add(hemi);

	// Soft cool-misty Kalaw morning daylight entering from the North window
	const morningWindowLight = new THREE.DirectionalLight(0xdce6f0, 0.56);
	morningWindowLight.position.set(-1.2, 4.0, -7.2);
	morningWindowLight.target.position.set(0.4, 0.8, 1.2);
	group.add(morningWindowLight);
	group.add(morningWindowLight.target);

	// Downward-only warm amber SpotLight from the center pendant lamp
	// (so the conical shade naturally blocks light upward and keeps the ceiling above the rod dark)
	const PENDANT_LIGHT_INTENSITY = 11.5;
	const pendantLight = new THREE.SpotLight(0xffc278, PENDANT_LIGHT_INTENSITY, 13.5, Math.PI / 2.05, 0.72, 1.25);
	pendantLight.position.set(0, dropBottomY - 0.56, 0.25);
	pendantLight.target.position.set(0, 0, 0.25);
	group.add(pendantLight);
	group.add(pendantLight.target);

	const toggleLightSwitch = (type: LightSwitchType): boolean => {
		if (type === 'pendant') {
			pendantOn = !pendantOn;
			pendantLight.intensity = pendantOn ? PENDANT_LIGHT_INTENSITY : 0;
			bulbMat.color.setHex(pendantOn ? 0xffe4b3 : 0x4a433b);
			upperSwitch.rockerPivot.rotation.x = pendantOn ? 0.14 : -0.14;
			upperSwitch.ledMat.color.setHex(pendantOn ? 0x22e55a : 0x6e757f);
			upperSwitch.ledGlowMat.opacity = pendantOn ? 0.28 : 0;
			return pendantOn;
		} else {
			coveOn = !coveOn;
			for (const light of coveLights) {
				light.intensity = coveOn ? COVE_LIGHT_INTENSITY : 0;
			}
			coveStripMat.color.setHex(coveOn ? 0xf4f7ff : 0x3a3733);
			lowerSwitch.rockerPivot.rotation.x = coveOn ? 0.14 : -0.14;
			lowerSwitch.ledMat.color.setHex(coveOn ? 0x22e55a : 0x6e757f);
			lowerSwitch.ledGlowMat.opacity = coveOn ? 0.28 : 0;
			return coveOn;
		}
	};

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

		// Smooth slow door swing + living cosmic universe portal animation
		const targetDoorAngle = doorPortalOpen ? DOOR_OPEN_ANGLE : DOOR_CLOSED_ANGLE;
		doorCurrentAngle += (targetDoorAngle - doorCurrentAngle) * Math.min(1, dt * 1.9);
		doorPivot.rotation.y = doorCurrentAngle;

		const portalOpenFactor = Math.max(
			0,
			Math.min(1, (doorCurrentAngle - DOOR_CLOSED_ANGLE) / (DOOR_OPEN_ANGLE - DOOR_CLOSED_ANGLE))
		);
		portalBackMat.opacity = 0.06 + portalOpenFactor * 0.94;
		portalVortexMat.opacity = portalOpenFactor * (0.68 + Math.sin(elapsedSec * 2.4) * 0.12);
		portalVortexMesh.rotation.z = elapsedSec * 0.42;
		portalRimMat.opacity = portalOpenFactor * (0.72 + Math.sin(elapsedSec * 3.1) * 0.18);
		doorGlow.intensity = 0.45 + portalOpenFactor * 2.4;
		doorGlow.color.setHex(portalOpenFactor > 0.35 ? 0xd2a8ff : 0xffcf88);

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
		doorTarget,
		portalTarget,
		leaf,
		...doorPanels,
		knobPlate,
		knob,
		keyhole,
		portalBackMesh,
		portalVortexMesh,
		portalRimTop,
		portalRimLeft,
		portalRimRight,
		vistaBackdrop,
		skyCap,
		snowPoints,
		bulb,
		northCoveStrip,
		southCoveStrip,
		westCoveStrip,
		eastCoveStrip,
		upperSwitch.housing,
		upperSwitch.recess,
		upperSwitch.rocker,
		upperSwitch.ledBar,
		upperSwitch.ledGlow,
		upperSwitch.oRing,
		upperSwitch.hitPad,
		lowerSwitch.housing,
		lowerSwitch.recess,
		lowerSwitch.rocker,
		lowerSwitch.ledBar,
		lowerSwitch.ledGlow,
		lowerSwitch.oRing,
		lowerSwitch.hitPad,
		...animatedCurtains,
		...steamWisps.map((s) => s.mesh),
		...mistMeshes.map((m) => m.mesh)
	]);

	return {
		group,
		floorMesh,
		balconyTarget,
		doorTarget,
		portalTarget,
		switchTargets,
		toggleLightSwitch,
		toggleDoorPortal,
		isPortalOpen,
		updateEnvironment
	};
}
