import type * as ThreeTypes from 'three';
import {
	createBlankCanvasTexture,
	createContactShadowTexture,
	createDrawingPadTexture,
	createFabricWeaveTexture,
	createFurnitureWoodTexture,
	createSeikaiSketchbookTexture,
	createStudioTableTexture,
	createWovenRugTexture,
	createYellowComicBookTexture,
	createZenBookTexture
} from './textures';
import { createPadaukDroid } from './droid';
import { ROOM_BOUNDS, ROOM_D, ROOM_W } from './room';
import { mergeStaticMeshes } from './merge';

type THREEModule = typeof ThreeTypes;

export interface ObstacleAABB {
	minX: number;
	maxX: number;
	minZ: number;
	maxZ: number;
}

export interface BuiltStudioProps {
	group: ThreeTypes.Group;
	obstacles: ObstacleAABB[];
	blankCanvasMesh: ThreeTypes.Mesh;
	droidHitTarget: ThreeTypes.Mesh;
	toggleDroidDance: () => boolean;
	setPendantLightOn: (on: boolean) => void;
	updateProps: (elapsedSec: number, dt: number, beatLevel?: number, isMusicPlaying?: boolean) => void;
}

/**
 * Builds the lived-in artist apartment furniture and studio props:
 * A-frame easel, wooden worktable, paint-stained water jars with brushes,
 * palette with paint dabs, paint tubes, blank unpainted linen canvas,
 * wooden chair, stool, woven rug, potted plant, and floating shelf.
 */
export function buildStudioProps(THREE: THREEModule): BuiltStudioProps {
	const group = new THREE.Group();
	group.name = 'HomeStudioProps';
	const obstacles: ObstacleAABB[] = [];

	const shadowTex = createContactShadowTexture(THREE);
	const tableTex = createStudioTableTexture(THREE);
	const blankCanvasTex = createBlankCanvasTexture(THREE);
	const rugTex = createWovenRugTexture(THREE);
	const furnitureWoodTex = createFurnitureWoodTexture(THREE);
	const fabricWeaveTex = createFabricWeaveTexture(THREE, 8);
	const rugWeaveTex = createFabricWeaveTexture(THREE, 12);

	const woodMat = new THREE.MeshStandardMaterial({
		map: furnitureWoodTex,
		bumpMap: furnitureWoodTex,
		bumpScale: 0.009,
		color: 0xa6794f,
		roughness: 0.68,
		metalness: 0.04
	});
	const darkWoodMat = new THREE.MeshStandardMaterial({
		map: furnitureWoodTex,
		bumpMap: furnitureWoodTex,
		bumpScale: 0.009,
		color: 0x735032,
		roughness: 0.72,
		metalness: 0.05
	});
	const contactShadowMat = new THREE.MeshBasicMaterial({
		map: shadowTex,
		transparent: true,
		opacity: 0.55,
		depthWrite: false
	});
	const pendantCastShadowMat = new THREE.MeshBasicMaterial({
		map: shadowTex,
		transparent: true,
		opacity: 0.75,
		depthWrite: false
	});

	// Center ceiling pendant bulb XZ position & height (cast shadows project radially outward from here)
	const BULB_X = 0;
	const BULB_Z = 0.25;
	const BULB_Y = 2.63;

	const addShadow = (x: number, z: number, w: number, d: number, rotY = 0, height = 0.75) => {
		// 1. Soft ambient contact shadow directly underneath the furniture footprint
		const contact = new THREE.Mesh(new THREE.PlaneGeometry(w, d), contactShadowMat);
		contact.rotation.x = -Math.PI / 2;
		contact.rotation.z = rotY;
		contact.position.set(x, 0.0045, z);
		group.add(contact);

		// 2. Directional cast shadow projected radially outward away from the center ceiling bulb
		const dx = x - BULB_X;
		const dz = z - BULB_Z;
		const dist = Math.hypot(dx, dz);
		if (dist > 0.12) {
			const ux = dx / dist;
			const uz = dz / dist;
			const rawShift = ((dist * height) / Math.max(0.85, BULB_Y - height)) * 0.42;
			const shift = Math.min(0.68, rawShift);
			const halfW = Math.min(w, d) * 0.32;
			const sx = Math.max(-ROOM_W / 2 + halfW, Math.min(ROOM_W / 2 - halfW, x + ux * shift));
			const sz = Math.max(-ROOM_D / 2 + halfW, Math.min(ROOM_D / 2 - halfW, z + uz * shift));

			const castW = w * 1.08;
			const castD = d * 1.08;
			const cast = new THREE.Mesh(new THREE.PlaneGeometry(castW, castD), pendantCastShadowMat);
			cast.rotation.x = -Math.PI / 2;
			cast.rotation.z = rotY;
			cast.position.set(sx, 0.004, sz);
			group.add(cast);
		}
	};

	const setPendantLightOn = (on: boolean) => {
		pendantCastShadowMat.opacity = on ? 0.75 : 0.14;
	};

	// -------------------------------------------------------------------------
	// 1. Woven Studio Rug (center floor)
	// -------------------------------------------------------------------------
	const rug = new THREE.Mesh(
		new THREE.PlaneGeometry(3.6, 2.55),
		new THREE.MeshStandardMaterial({
			map: rugTex,
			bumpMap: rugWeaveTex,
			bumpScale: 0.016,
			roughness: 0.94,
			metalness: 0
		})
	);
	rug.rotation.x = -Math.PI / 2;
	rug.position.set(-0.25, 0.006, 0.45);
	group.add(rug);

	// -------------------------------------------------------------------------
	// 2. Wooden A-Frame Artist Easel (near sunlit North window)
	// -------------------------------------------------------------------------
	const easel = new THREE.Group();
	easel.position.set(-0.95, 0, -2.35);
	easel.rotation.y = 0.28;

	const legGeo = new THREE.BoxGeometry(0.048, 1.98, 0.038);
	const leftLeg = new THREE.Mesh(legGeo, woodMat);
	leftLeg.position.set(-0.26, 0.96, 0.14);
	leftLeg.rotation.z = -0.11;
	leftLeg.rotation.x = -0.14;
	easel.add(leftLeg);

	const rightLeg = new THREE.Mesh(legGeo, woodMat);
	rightLeg.position.set(0.26, 0.96, 0.14);
	rightLeg.rotation.z = 0.11;
	rightLeg.rotation.x = -0.14;
	easel.add(rightLeg);

	const centerMast = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.85, 0.036), darkWoodMat);
	centerMast.position.set(0, 1.02, 0.12);
	centerMast.rotation.x = -0.14;
	easel.add(centerMast);

	// Rear support leg
	const rearLeg = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.92, 0.036), darkWoodMat);
	rearLeg.position.set(0, 0.9, -0.34);
	rearLeg.rotation.x = 0.32;
	easel.add(rearLeg);

	// Horizontal canvas tray ledge
	const tray = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.045, 0.11), darkWoodMat);
	tray.position.set(0, 0.78, 0.22);
	tray.rotation.x = -0.14;
	easel.add(tray);

	// Lower crossbar
	const crossbar = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.036, 0.03), woodMat);
	crossbar.position.set(0, 0.34, 0.22);
	easel.add(crossbar);

	// Small paint-stained rag draped on easel ledge
	const easelRag = new THREE.Mesh(
		new THREE.BoxGeometry(0.14, 0.18, 0.02),
		new THREE.MeshStandardMaterial({ color: 0xe6ddd0, roughness: 0.95 })
	);
	easelRag.position.set(0.32, 0.7, 0.27);
	easelRag.rotation.z = 0.12;
	easel.add(easelRag);

	group.add(easel);
	addShadow(-0.95, -2.35, 1.35, 1.25, 0.28, 1.65);
	obstacles.push({ minX: -1.6, maxX: -0.3, minZ: -3.0, maxZ: -1.7 });

	// -------------------------------------------------------------------------
	// 3. Unpainted Blank Stretched Linen Canvas (leaning near North-West corner)
	// -------------------------------------------------------------------------
	const blankGroup = new THREE.Group();
	blankGroup.position.set(-3.35, 0, -3.92);
	blankGroup.rotation.y = 0.1;

	const blankW = 0.88;
	const blankH = 1.12;
	const blankD = 0.036;
	const blankCanvas = new THREE.Mesh(
		new THREE.BoxGeometry(blankW, blankH, blankD),
		[
			new THREE.MeshStandardMaterial({ color: 0xe7dfd0, roughness: 0.92 }),
			new THREE.MeshStandardMaterial({ color: 0xe7dfd0, roughness: 0.92 }),
			new THREE.MeshStandardMaterial({ color: 0xe7dfd0, roughness: 0.92 }),
			new THREE.MeshStandardMaterial({ color: 0xd8cebc, roughness: 0.92 }),
			new THREE.MeshStandardMaterial({ map: blankCanvasTex, roughness: 0.88 }),
			new THREE.MeshStandardMaterial({ color: 0x9b7952, roughness: 0.85 })
		]
	);
	blankCanvas.position.set(0, blankH / 2 - 0.01, 0.09);
	blankCanvas.rotation.x = -0.16;
	blankGroup.add(blankCanvas);
	group.add(blankGroup);
	addShadow(-3.35, -3.86, 1.05, 0.45);

	// -------------------------------------------------------------------------
	// 4. Artist Wooden Worktable (East wall) + Paint Jars, Brushes, Palette, Tubes
	// -------------------------------------------------------------------------
	const tableX = 4.24;
	const tableZ = -0.55;
	const tableW = 0.86; // X depth
	const tableL = 2.45; // Z length
	const tableH = 0.78;

	const tableGroup = new THREE.Group();
	tableGroup.position.set(tableX, 0, tableZ);

	const tabletop = new THREE.Mesh(
		new THREE.BoxGeometry(tableW, 0.055, tableL),
		new THREE.MeshStandardMaterial({ map: tableTex, roughness: 0.72, metalness: 0.03 })
	);
	tabletop.position.y = tableH - 0.0275;
	tableGroup.add(tabletop);

	// 4 legs + lower stretcher shelf
	const tLegGeo = new THREE.BoxGeometry(0.06, tableH - 0.05, 0.06);
	for (const lx of [-tableW / 2 + 0.06, tableW / 2 - 0.06]) {
		for (const lz of [-tableL / 2 + 0.08, tableL / 2 - 0.08]) {
			const leg = new THREE.Mesh(tLegGeo, darkWoodMat);
			leg.position.set(lx, (tableH - 0.05) / 2, lz);
			tableGroup.add(leg);
		}
	}

	const lowerShelf = new THREE.Mesh(new THREE.BoxGeometry(tableW - 0.16, 0.03, tableL - 0.2), woodMat);
	lowerShelf.position.y = 0.22;
	tableGroup.add(lowerShelf);

	// 5 Stacked Framed Blank Canvases resting on the lower shelf under the worktable
	const stackFrameMat = new THREE.MeshStandardMaterial({ color: 0x5d4129, roughness: 0.7 });
	const stackLinenMat = new THREE.MeshStandardMaterial({ map: blankCanvasTex, roughness: 0.88 });
	for (let i = 0; i < 5; i++) {
		const cw = 0.56 - (i % 2) * 0.03;
		const cd = 0.44 - (i % 3) * 0.02;
		const ch = 0.028;
		const stackItem = new THREE.Group();
		stackItem.position.set(
			(i % 2 === 0 ? -0.02 : 0.015),
			0.235 + i * (ch + 0.002) + ch / 2,
			0.25 + (i - 2) * 0.018
		);
		stackItem.rotation.y = (i - 2) * 0.045;

		// Outer wood frame
		const frame = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), stackFrameMat);
		stackItem.add(frame);
		// Blank stretched linen top face
		const linen = new THREE.Mesh(
			new THREE.PlaneGeometry(cw - 0.05, cd - 0.05),
			stackLinenMat
		);
		linen.rotation.x = -Math.PI / 2;
		linen.position.y = ch / 2 + 0.001;
		stackItem.add(linen);
		tableGroup.add(stackItem);
	}

	// Helper: Paint-stained water jar with brushes sticking out
	const addWaterJarWithBrushes = (
		jx: number,
		jz: number,
		waterColor: number,
		stainColor: number,
		brushCount: number
	) => {
		const jar = new THREE.Group();
		jar.position.set(jx, tableH, jz);

		// Glass outer jar
		const glass = new THREE.Mesh(
			new THREE.CylinderGeometry(0.052, 0.048, 0.14, 16, 1, true),
			new THREE.MeshStandardMaterial({
				color: 0xeef6f4,
				transparent: true,
				opacity: 0.38,
				roughness: 0.15,
				metalness: 0.08,
				side: THREE.DoubleSide
			})
		);
		glass.position.y = 0.07;
		jar.add(glass);

		// Murky paint-stained water inside
		const water = new THREE.Mesh(
			new THREE.CylinderGeometry(0.046, 0.043, 0.095, 14),
			new THREE.MeshStandardMaterial({
				color: waterColor,
				transparent: true,
				opacity: 0.82,
				roughness: 0.22
			})
		);
		water.position.y = 0.05;
		jar.add(water);

		// Paint smudge band around rim
		const rimStain = new THREE.Mesh(
			new THREE.TorusGeometry(0.05, 0.006, 8, 16),
			new THREE.MeshStandardMaterial({ color: stainColor, roughness: 0.65 })
		);
		rimStain.rotation.x = Math.PI / 2;
		rimStain.position.y = 0.136;
		jar.add(rimStain);

		// Paintbrushes sticking out at natural angles
		const handleColors = [0xc28a4b, 0x2f3b4c, 0x8f3328, 0x3b6e56, 0xd4a44a, 0x4b3b2f];
		const tipColors = [0xfab304, 0x2f6db5, 0xd64531, 0xf2ece1, 0x3f8f63, 0x1e1e1e];

		for (let i = 0; i < brushCount; i++) {
			const angle = (i / brushCount) * Math.PI * 2 + 0.4;
			const tilt = 0.16 + (i % 3) * 0.07;
			const brush = new THREE.Group();
			brush.position.set(Math.cos(angle) * 0.015, 0.11, Math.sin(angle) * 0.015);
			brush.rotation.z = Math.cos(angle) * tilt;
			brush.rotation.x = Math.sin(angle) * tilt;

			const len = 0.22 + (i % 3) * 0.035;
			const handle = new THREE.Mesh(
				new THREE.CylinderGeometry(0.0045, 0.006, len, 7),
				new THREE.MeshStandardMaterial({ color: handleColors[i % handleColors.length], roughness: 0.55 })
			);
			handle.position.y = len / 2 - 0.07;
			brush.add(handle);

			// Metal ferrule
			const ferrule = new THREE.Mesh(
				new THREE.CylinderGeometry(0.0065, 0.0055, 0.025, 7),
				new THREE.MeshStandardMaterial({ color: 0xc9c9c9, metalness: 0.75, roughness: 0.3 })
			);
			ferrule.position.y = len - 0.065;
			brush.add(ferrule);

			// Bristle tip dipped in paint
			const bristle = new THREE.Mesh(
				new THREE.ConeGeometry(0.008, 0.028, 7),
				new THREE.MeshStandardMaterial({ color: tipColors[i % tipColors.length], roughness: 0.7 })
			);
			bristle.position.y = len - 0.04;
			brush.add(bristle);

			jar.add(brush);
		}

		tableGroup.add(jar);
	};

	addWaterJarWithBrushes(-0.18, -0.78, 0x4b7485, 0x3d7d96, 6);
	addWaterJarWithBrushes(-0.08, -0.58, 0x9e6e48, 0xd98a2b, 4);

	// Wooden Paint Palette with raised colorful paint dabs
	const palette = new THREE.Group();
	palette.position.set(-0.15, tableH + 0.008, -0.18);
	palette.rotation.y = 0.42;

	const palBoard = new THREE.Mesh(
		new THREE.CylinderGeometry(0.17, 0.17, 0.012, 20),
		new THREE.MeshStandardMaterial({ color: 0xb98d5c, roughness: 0.7 })
	);
	palBoard.scale.set(1.25, 1, 0.88);
	palette.add(palBoard);

	const paintDabs: Array<[number, number, number]> = [
		[-0.12, -0.04, 0xfab304], // Padauk gold
		[-0.08, -0.09, 0xd64531], // Vermilion
		[0.01, -0.1, 0x2b5da8], // Ultramarine
		[0.09, -0.07, 0x2f7d57], // Viridian
		[0.12, 0.01, 0x6b3f24], // Burnt umber
		[0.06, 0.08, 0xf5f1e6] // Titanium white
	];
	for (const [dx, dz, col] of paintDabs) {
		const dab = new THREE.Mesh(
			new THREE.SphereGeometry(0.024, 10, 8),
			new THREE.MeshStandardMaterial({ color: col, roughness: 0.35 })
		);
		dab.scale.set(1.1, 0.42, 0.95);
		dab.position.set(dx, 0.012, dz);
		palette.add(dab);
	}
	tableGroup.add(palette);

	// Scattered Paint Tubes on table
	const tubeSpecs: Array<[number, number, number, number]> = [
		[-0.26, 0.14, 0.3, 0xfab304],
		[-0.22, 0.24, -0.5, 0xd64531],
		[-0.14, 0.18, 1.1, 0x2b5da8],
		[-0.28, 0.32, 0.85, 0xf2eee4],
		[-0.17, 0.34, -0.2, 0x2f7d57]
	];
	for (const [tx, tz, rot, col] of tubeSpecs) {
		const tube = new THREE.Group();
		tube.position.set(tx, tableH + 0.014, tz);
		tube.rotation.y = rot;

		const body = new THREE.Mesh(
			new THREE.CylinderGeometry(0.011, 0.013, 0.095, 10),
			new THREE.MeshStandardMaterial({ color: col, roughness: 0.42, metalness: 0.18 })
		);
		body.rotation.z = Math.PI / 2;
		tube.add(body);

		const cap = new THREE.Mesh(
			new THREE.CylinderGeometry(0.007, 0.007, 0.016, 8),
			new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 })
		);
		cap.rotation.z = Math.PI / 2;
		cap.position.x = 0.054;
		tube.add(cap);
		tableGroup.add(tube);
	}

	// Open Sketchbook on lower corner of table
	const sketchbook = new THREE.Mesh(
		new THREE.BoxGeometry(0.28, 0.018, 0.36),
		new THREE.MeshStandardMaterial({ color: 0xf4ede0, roughness: 0.9 })
	);
	sketchbook.position.set(-0.18, tableH + 0.009, 0.88);
	sketchbook.rotation.y = -0.18;
	tableGroup.add(sketchbook);

	group.add(tableGroup);
	addShadow(tableX, tableZ, tableW + 0.35, tableL + 0.35, 0, 0.82);
	obstacles.push({
		minX: tableX - tableW / 2 - 0.25,
		maxX: tableX + tableW / 2 + 0.25,
		minZ: tableZ - tableL / 2 - 0.25,
		maxZ: tableZ + tableL / 2 + 0.25
	});

	// -------------------------------------------------------------------------
	// 5. Wooden Studio Chair (West-South area, holds a leaning painting)
	// -------------------------------------------------------------------------
	const chairX = -2.45;
	const chairZ = 1.65;
	const chairRot = 0.62;
	const chair = new THREE.Group();
	chair.position.set(chairX, 0, chairZ);
	chair.rotation.y = chairRot;

	const seatY = 0.46;
	const seat = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.036, 0.46), woodMat);
	seat.position.y = seatY;
	chair.add(seat);

	const cLegGeo = new THREE.CylinderGeometry(0.02, 0.017, seatY, 8);
	for (const lx of [-0.19, 0.19]) {
		for (const lz of [-0.18, 0.18]) {
			const cLeg = new THREE.Mesh(cLegGeo, darkWoodMat);
			cLeg.position.set(lx, seatY / 2, lz);
			chair.add(cLeg);
		}
	}

	// Backrest posts + slats
	for (const bx of [-0.19, 0.19]) {
		const post = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.48, 8), darkWoodMat);
		post.position.set(bx, seatY + 0.24, -0.2);
		post.rotation.x = -0.08;
		chair.add(post);
	}
	for (const by of [seatY + 0.22, seatY + 0.4]) {
		const slat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.02), woodMat);
		slat.position.set(0, by, -0.215);
		chair.add(slat);
	}

	group.add(chair);
	addShadow(chairX, chairZ, 0.85, 0.85, chairRot, 0.85);
	obstacles.push({
		minX: chairX - 0.42,
		maxX: chairX + 0.42,
		minZ: chairZ - 0.42,
		maxZ: chairZ + 0.42
	});

	// -------------------------------------------------------------------------
	// 6. Round Wooden Artist Stool (near easel with small paint jar)
	// -------------------------------------------------------------------------
	const stoolX = 1.75;
	const stoolZ = -2.25;
	const stool = new THREE.Group();
	stool.position.set(stoolX, 0, stoolZ);

	const stoolTop = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.038, 20), woodMat);
	stoolTop.position.y = 0.52;
	stool.add(stoolTop);

	for (let i = 0; i < 3; i++) {
		const a = (i / 3) * Math.PI * 2;
		const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.014, 0.54, 8), darkWoodMat);
		sLeg.position.set(Math.cos(a) * 0.14, 0.25, Math.sin(a) * 0.14);
		sLeg.rotation.z = -Math.cos(a) * 0.12;
		sLeg.rotation.x = Math.sin(a) * 0.12;
		stool.add(sLeg);
	}
	group.add(stool);
	addShadow(stoolX, stoolZ, 0.72, 0.72, 0, 0.55);
	obstacles.push({
		minX: stoolX - 0.35,
		maxX: stoolX + 0.35,
		minZ: stoolZ - 0.35,
		maxZ: stoolZ + 0.35
	});

	// -------------------------------------------------------------------------
	// 7. Potted Indoor Studio Plant (North-East corner catching sunlight)
	// -------------------------------------------------------------------------
	const plantX = 3.85;
	const plantZ = -3.35;
	const plant = new THREE.Group();
	plant.position.set(plantX, 0, plantZ);

	const pot = new THREE.Mesh(
		new THREE.CylinderGeometry(0.24, 0.18, 0.38, 18),
		new THREE.MeshStandardMaterial({ color: 0xb6623d, roughness: 0.85 })
	);
	pot.position.y = 0.19;
	plant.add(pot);

	const soil = new THREE.Mesh(
		new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16),
		new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.98 })
	);
	soil.position.y = 0.36;
	plant.add(soil);

	const leafMat = new THREE.MeshStandardMaterial({
		color: 0x3e6b48,
		roughness: 0.62,
		side: THREE.DoubleSide
	});
	const stemMat = new THREE.MeshStandardMaterial({ color: 0x2f5437, roughness: 0.75 });

	for (let i = 0; i < 8; i++) {
		const angle = (i / 8) * Math.PI * 2 + 0.25;
		const h = 0.55 + (i % 3) * 0.22;
		const branch = new THREE.Group();
		branch.position.y = 0.35;
		branch.rotation.y = angle;

		const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.011, h, 6), stemMat);
		stem.position.set(0, h / 2, 0.08);
		stem.rotation.x = 0.28 + (i % 2) * 0.14;
		branch.add(stem);

		const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), leafMat);
		leaf.scale.set(0.85, 0.08, 1.35);
		leaf.position.set(0, h * 0.92, 0.22 + (i % 2) * 0.08);
		leaf.rotation.x = 0.45;
		branch.add(leaf);

		plant.add(branch);
	}
	group.add(plant);
	addShadow(plantX, plantZ, 0.85, 0.85, 0, 1.05);
	obstacles.push({
		minX: plantX - 0.42,
		maxX: plantX + 0.42,
		minZ: plantZ - 0.42,
		maxZ: plantZ + 0.42
	});

	// -------------------------------------------------------------------------
	// 8. Floating Wooden Picture Ledge (East wall above worktable)
	// -------------------------------------------------------------------------
	const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 1.7), darkWoodMat);
	ledge.position.set(4.91, 1.56, -0.55);
	group.add(ledge);

	// -------------------------------------------------------------------------
	// 9. Cozy Studio Sofa Couch (South-Center, facing the Kalaw window & easel)
	//    Built with beveled rounded-rectangle extrusions & sculpted plush pillows
	// -------------------------------------------------------------------------
	const createRoundedBoxGeo = (
		w: number,
		h: number,
		d: number,
		cornerR: number,
		bevel: number
	): ThreeTypes.ExtrudeGeometry => {
		const bw = Math.max(0.02, w - bevel * 2);
		const bh = Math.max(0.02, h - bevel * 2);
		const bd = Math.max(0.01, d - bevel * 2);
		const r = Math.min(cornerR, bw / 2 - 0.002, bh / 2 - 0.002);
		const hw = bw / 2;
		const hh = bh / 2;

		const shape = new THREE.Shape();
		shape.moveTo(-hw + r, -hh);
		shape.lineTo(hw - r, -hh);
		shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
		shape.lineTo(hw, hh - r);
		shape.quadraticCurveTo(hw, hh, hw - r, hh);
		shape.lineTo(-hw + r, hh);
		shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
		shape.lineTo(-hw, -hh + r);
		shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

		const geo = new THREE.ExtrudeGeometry(shape, {
			depth: bd,
			bevelEnabled: true,
			bevelThickness: bevel,
			bevelSize: bevel,
			bevelSegments: 4,
			curveSegments: 8
		});
		geo.center();
		return geo;
	};

	const createPlushPillowGeo = (radius = 0.21): ThreeTypes.SphereGeometry => {
		const geo = new THREE.SphereGeometry(radius, 22, 16);
		const pos = geo.attributes.position;
		for (let i = 0; i < pos.count; i++) {
			const x = pos.getX(i);
			const y = pos.getY(i);
			const z = pos.getZ(i);
			// Softly square-ish puffy cushion silhouette with rounded edges
			const sq = 1 + 0.16 * (Math.abs(x * y) / (radius * radius));
			pos.setXYZ(i, x * 1.05 * sq, y * 0.92 * sq, z * 0.44);
		}
		geo.computeVertexNormals();
		return geo;
	};

	const sofaX = 0.15;
	const sofaZ = 2.95;
	const sofa = new THREE.Group();
	sofa.position.set(sofaX, 0, sofaZ);

	const fabricMat = new THREE.MeshStandardMaterial({
		color: 0x6b5644, // warm muted cocoa-taupe linen
		bumpMap: fabricWeaveTex,
		bumpScale: 0.016,
		roughness: 0.92,
		metalness: 0
	});
	const cushionMat = new THREE.MeshStandardMaterial({
		color: 0x7a634f,
		bumpMap: fabricWeaveTex,
		bumpScale: 0.015,
		roughness: 0.9,
		metalness: 0
	});
	const pillowGoldMat = new THREE.MeshStandardMaterial({
		color: 0xc88d3a,
		bumpMap: fabricWeaveTex,
		bumpScale: 0.012,
		roughness: 0.88
	});
	const pillowSageMat = new THREE.MeshStandardMaterial({
		color: 0x5d7260,
		bumpMap: fabricWeaveTex,
		bumpScale: 0.012,
		roughness: 0.88
	});

	// Tapered wooden sofa legs
	for (const lx of [-0.86, 0.86]) {
		for (const lz of [-0.31, 0.31]) {
			const sLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.016, 0.16, 10), darkWoodMat);
			sLeg.position.set(lx, 0.08, lz);
			sofa.add(sLeg);
		}
	}

	// Softly rounded upholstered base frame
	const sofaBase = new THREE.Mesh(createRoundedBoxGeo(1.96, 0.18, 0.82, 0.05, 0.028), fabricMat);
	sofaBase.position.set(0, 0.24, 0);
	sofa.add(sofaBase);

	// Two thick, softly pillowed seat cushions
	const seatCushionGeo = createRoundedBoxGeo(0.87, 0.16, 0.72, 0.06, 0.045);
	for (const cx of [-0.45, 0.45]) {
		const seatCushion = new THREE.Mesh(seatCushionGeo, cushionMat);
		seatCushion.position.set(cx, 0.39, -0.04);
		sofa.add(seatCushion);
	}

	// Softly rounded low backrest + two plush back cushions
	const backrest = new THREE.Mesh(createRoundedBoxGeo(1.96, 0.46, 0.18, 0.07, 0.04), fabricMat);
	backrest.position.set(0, 0.56, 0.33);
	sofa.add(backrest);

	const backCushionGeo = createRoundedBoxGeo(0.84, 0.36, 0.16, 0.08, 0.048);
	for (const cx of [-0.44, 0.44]) {
		const backCushion = new THREE.Mesh(backCushionGeo, cushionMat);
		backCushion.position.set(cx, 0.59, 0.21);
		backCushion.rotation.x = -0.14;
		sofa.add(backCushion);
	}

	// Rounded curved armrests
	const armGeo = createRoundedBoxGeo(0.16, 0.36, 0.82, 0.065, 0.042);
	for (const ax of [-0.91, 0.91]) {
		const arm = new THREE.Mesh(armGeo, fabricMat);
		arm.position.set(ax, 0.48, 0);
		sofa.add(arm);
	}

	// Two plump sculpted throw pillows
	const pillowGeo = createPlushPillowGeo(0.2);
	const pillowL = new THREE.Mesh(pillowGeo, pillowGoldMat);
	pillowL.position.set(-0.62, 0.58, 0.1);
	pillowL.rotation.set(-0.22, 0.34, 0.14);
	sofa.add(pillowL);

	const pillowR = new THREE.Mesh(pillowGeo, pillowSageMat);
	pillowR.scale.setScalar(0.92);
	pillowR.position.set(0.64, 0.57, 0.11);
	pillowR.rotation.set(-0.18, -0.36, -0.12);
	sofa.add(pillowR);

	group.add(sofa);
	addShadow(sofaX, sofaZ, 2.25, 1.15, 0, 0.78);
	obstacles.push({
		minX: sofaX - 1.18,
		maxX: sofaX + 1.18,
		minZ: sofaZ - 0.62,
		maxZ: sofaZ + 0.62
	});

	// -------------------------------------------------------------------------
	// 10. Warm Cozy Floor Lamp (beside the sofa)
	// -------------------------------------------------------------------------
	const lampX = -1.2;
	const lampZ = 2.9;
	const floorLamp = new THREE.Group();
	floorLamp.position.set(lampX, 0, lampZ);

	const brassMat = new THREE.MeshStandardMaterial({
		color: 0xc99c4a,
		roughness: 0.35,
		metalness: 0.78
	});

	const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.03, 20), darkWoodMat);
	lampBase.position.y = 0.015;
	floorLamp.add(lampBase);

	const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 1.56, 10), brassMat);
	lampStem.position.y = 0.79;
	floorLamp.add(lampStem);

	const lampShade = new THREE.Mesh(
		new THREE.CylinderGeometry(0.16, 0.24, 0.28, 22, 1, true),
		new THREE.MeshStandardMaterial({
			color: 0xf4dec0,
			emissive: 0xd98a36,
			emissiveIntensity: 0.55,
			roughness: 0.88,
			side: THREE.DoubleSide
		})
	);
	lampShade.position.y = 1.58;
	floorLamp.add(lampShade);

	const lampBulb = new THREE.Mesh(
		new THREE.SphereGeometry(0.045, 12, 10),
		new THREE.MeshBasicMaterial({ color: 0xffdf9e })
	);
	lampBulb.position.y = 1.55;
	floorLamp.add(lampBulb);

	const lampLight = new THREE.PointLight(0xffb45c, 1.15, 7.5, 1.7);
	lampLight.position.y = 1.52;
	floorLamp.add(lampLight);

	group.add(floorLamp);
	addShadow(lampX, lampZ, 0.55, 0.55);
	obstacles.push({
		minX: lampX - 0.32,
		maxX: lampX + 0.32,
		minZ: lampZ - 0.32,
		maxZ: lampZ + 0.32
	});

	// -------------------------------------------------------------------------
	// 11. Side Desk Table with Open Laptop & Studio Soundbox Speaker
	// -------------------------------------------------------------------------
	const deskX = 2.15;
	const deskZ = 2.45;
	const deskRot = -0.28;
	const deskH = 0.72;
	const deskW = 1.12;
	const deskD = 0.58;

	const deskGroup = new THREE.Group();
	deskGroup.position.set(deskX, 0, deskZ);
	deskGroup.rotation.y = deskRot;

	const deskTop = new THREE.Mesh(new THREE.BoxGeometry(deskW, 0.042, deskD), woodMat);
	deskTop.position.y = deskH - 0.021;
	deskGroup.add(deskTop);

	for (const lx of [-deskW / 2 + 0.06, deskW / 2 - 0.06]) {
		for (const lz of [-deskD / 2 + 0.06, deskD / 2 - 0.06]) {
			const dLeg = new THREE.Mesh(new THREE.BoxGeometry(0.044, deskH - 0.04, 0.044), darkWoodMat);
			dLeg.position.set(lx, (deskH - 0.04) / 2, lz);
			deskGroup.add(dLeg);
		}
	}

	// Open Laptop (left-center of desk)
	const laptop = new THREE.Group();
	laptop.position.set(-0.18, deskH, 0.02);
	laptop.rotation.y = 0.14;

	const metalMat = new THREE.MeshStandardMaterial({
		color: 0x2c2f33,
		roughness: 0.42,
		metalness: 0.65
	});
	const laptopBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.012, 0.23), metalMat);
	laptopBase.position.y = 0.006;
	laptop.add(laptopBase);

	const keyboardMat = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.8 });
	const keyboard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.004, 0.11), keyboardMat);
	keyboard.position.set(0, 0.013, -0.02);
	laptop.add(keyboard);

	// Hinged screen lid tilted back
	const lidPivot = new THREE.Group();
	lidPivot.position.set(0, 0.012, -0.11);
	lidPivot.rotation.x = -0.32;

	const lidBack = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.008), metalMat);
	lidBack.position.set(0, 0.11, 0);
	lidPivot.add(lidBack);

	// Warm softly glowing laptop display
	const screenMesh = new THREE.Mesh(
		new THREE.PlaneGeometry(0.315, 0.195),
		new THREE.MeshBasicMaterial({ color: 0x2e2a24 })
	);
	screenMesh.position.set(0, 0.11, 0.005);
	lidPivot.add(screenMesh);

	const screenGlowAccent = new THREE.Mesh(
		new THREE.PlaneGeometry(0.18, 0.08),
		new THREE.MeshBasicMaterial({ color: 0x7a623f })
	);
	screenGlowAccent.position.set(-0.04, 0.12, 0.006);
	lidPivot.add(screenGlowAccent);

	laptop.add(lidPivot);
	deskGroup.add(laptop);

	// Studio Soundbox / Bluetooth Speaker (right side of desk)
	const speaker = new THREE.Group();
	speaker.position.set(0.3, deskH, -0.04);
	speaker.rotation.y = -0.25;

	const spkBody = new THREE.Mesh(
		new THREE.BoxGeometry(0.26, 0.15, 0.13),
		new THREE.MeshStandardMaterial({ color: 0x22201e, roughness: 0.72, metalness: 0.15 })
	);
	spkBody.position.y = 0.075;
	speaker.add(spkBody);

	// Front speaker grille
	const spkGrille = new THREE.Mesh(
		new THREE.BoxGeometry(0.24, 0.125, 0.012),
		new THREE.MeshStandardMaterial({ color: 0x36322e, roughness: 0.9 })
	);
	spkGrille.position.set(0, 0.075, 0.064);
	speaker.add(spkGrille);

	// Dual speaker driver rings
	const driverMat = new THREE.MeshStandardMaterial({
		color: 0x181615,
		roughness: 0.5,
		metalness: 0.3
	});
	for (const dx of [-0.058, 0.058]) {
		const driver = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.008, 16), driverMat);
		driver.rotation.x = Math.PI / 2;
		driver.position.set(dx, 0.075, 0.07);
		speaker.add(driver);
	}

	// Top brass volume knob + tiny warm amber power LED
	const volKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.018, 12), brassMat);
	volKnob.position.set(0.08, 0.158, 0);
	speaker.add(volKnob);

	const led = new THREE.Mesh(
		new THREE.SphereGeometry(0.0045, 8, 8),
		new THREE.MeshBasicMaterial({ color: 0xfab304 })
	);
	led.position.set(0.098, 0.126, 0.071);
	speaker.add(led);

	deskGroup.add(speaker);
	group.add(deskGroup);
	addShadow(deskX, deskZ, deskW + 0.28, deskD + 0.28, deskRot, 0.76);
	obstacles.push({
		minX: deskX - 0.72,
		maxX: deskX + 0.72,
		minZ: deskZ - 0.48,
		maxZ: deskZ + 0.48
	});

	// -------------------------------------------------------------------------
	// 12. Glass Coffee Table in front of the Sofa Couch + Powered-on JBL Speaker
	//     + Personal Studio Objects (Wallet, Casio, Books, Pastels, Pens, Giiker, Sketchbooks)
	// -------------------------------------------------------------------------
	const ctX = 0.15;
	const ctZ = 1.98;
	const ctW = 1.36;
	const ctD = 0.72;
	const ctH = 0.42;

	const coffeeTable = new THREE.Group();
	coffeeTable.position.set(ctX, 0, ctZ);

	const ctFrameMat = new THREE.MeshStandardMaterial({
		color: 0x2a2420,
		roughness: 0.48,
		metalness: 0.35
	});

	// 4 sleek legs + perimeter frame rails
	for (const lx of [-ctW / 2 + 0.05, ctW / 2 - 0.05]) {
		for (const lz of [-ctD / 2 + 0.05, ctD / 2 - 0.05]) {
			const leg = new THREE.Mesh(new THREE.BoxGeometry(0.032, ctH - 0.02, 0.032), ctFrameMat);
			leg.position.set(lx, (ctH - 0.02) / 2, lz);
			coffeeTable.add(leg);
		}
	}
	for (const rz of [-ctD / 2 + 0.05, ctD / 2 - 0.05]) {
		const rail = new THREE.Mesh(new THREE.BoxGeometry(ctW - 0.1, 0.024, 0.024), ctFrameMat);
		rail.position.set(0, ctH - 0.024, rz);
		coffeeTable.add(rail);
	}
	for (const rx of [-ctW / 2 + 0.05, ctW / 2 - 0.05]) {
		const rail = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, ctD - 0.1), ctFrameMat);
		rail.position.set(rx, ctH - 0.024, 0);
		coffeeTable.add(rail);
	}

	// Translucent beveled glass tabletop
	const glassTop = new THREE.Mesh(
		new THREE.BoxGeometry(ctW, 0.014, ctD),
		new THREE.MeshStandardMaterial({
			color: 0xdce8e6,
			transparent: true,
			opacity: 0.36,
			roughness: 0.08,
			metalness: 0.18
		})
	);
	glassTop.position.y = ctH - 0.007;
	coffeeTable.add(glassTop);

	const topY = ctH;

	// (a) Powered-on JBL Cylindrical Bluetooth Speaker (center-back)
	const jbl = new THREE.Group();
	jbl.position.set(-0.04, topY + 0.046, -0.18);
	jbl.rotation.y = 0.14;

	const jblBody = new THREE.Mesh(
		new THREE.CylinderGeometry(0.044, 0.044, 0.21, 22),
		new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.84, metalness: 0.1 })
	);
	jblBody.rotation.z = Math.PI / 2;
	jbl.add(jblBody);

	// Iconic orange-red JBL front logo badge
	const jblBadge = new THREE.Mesh(
		new THREE.BoxGeometry(0.046, 0.026, 0.006),
		new THREE.MeshStandardMaterial({ color: 0xe84b1a, roughness: 0.4 })
	);
	jblBadge.position.set(0, 0.002, 0.043);
	jbl.add(jblBadge);

	// Dual passive bass radiators on both ends (animated subtle bass pulse!)
	const jblRadiators: ThreeTypes.Mesh[] = [];
	const radMat = new THREE.MeshStandardMaterial({
		color: 0x2a2d31,
		roughness: 0.55,
		metalness: 0.35
	});
	const radAccentMat = new THREE.MeshBasicMaterial({ color: 0xff5a26 });
	for (const side of [-1, 1]) {
		const rad = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.01, 18), radMat);
		rad.rotation.z = Math.PI / 2;
		rad.position.x = side * 0.106;
		rad.userData.side = side;
		jbl.add(rad);
		jblRadiators.push(rad);

		const ring = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.003, 6, 16), radAccentMat);
		ring.rotation.y = Math.PI / 2;
		ring.position.x = side * 0.111;
		jbl.add(ring);
	}

	// Powered-on glowing white/cyan power button LED + 5 battery bar LEDs on top
	const jblPowerLed = new THREE.Mesh(
		new THREE.CylinderGeometry(0.007, 0.007, 0.004, 12),
		new THREE.MeshBasicMaterial({ color: 0x6ef2ff })
	);
	jblPowerLed.position.set(-0.04, 0.044, 0.008);
	jbl.add(jblPowerLed);

	const jblBattMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
	for (let b = 0; b < 5; b++) {
		const dot = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.003, 0.005), jblBattMat);
		dot.position.set(-0.016 + b * 0.01, 0.044, 0.012);
		jbl.add(dot);
	}
	coffeeTable.add(jbl);

	// (b) Master Art J.101 Drawing Pad + Seikai Spiral Sketchbook (left side)
	const padTex = createDrawingPadTexture(THREE);
	const seikaiTex = createSeikaiSketchbookTexture(THREE);
	const pageSideMat = new THREE.MeshStandardMaterial({ color: 0xede6da, roughness: 0.9 });

	const drawingPad = new THREE.Mesh(
		new THREE.BoxGeometry(0.24, 0.012, 0.33),
		[
			pageSideMat,
			pageSideMat,
			new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.72 }),
			pageSideMat,
			pageSideMat,
			pageSideMat
		]
	);
	drawingPad.position.set(-0.44, topY + 0.006, -0.06);
	drawingPad.rotation.y = 0.22;
	coffeeTable.add(drawingPad);

	const seikaiGroup = new THREE.Group();
	seikaiGroup.position.set(-0.36, topY + 0.02, 0.04);
	seikaiGroup.rotation.y = -0.18;

	const seikaiBook = new THREE.Mesh(
		new THREE.BoxGeometry(0.19, 0.014, 0.26),
		[
			pageSideMat,
			pageSideMat,
			new THREE.MeshStandardMaterial({ map: seikaiTex, roughness: 0.78 }),
			pageSideMat,
			pageSideMat,
			pageSideMat
		]
	);
	seikaiGroup.add(seikaiBook);

	// Spiral metal wire binding along left edge of Seikai sketchbook
	const wireMat = new THREE.MeshStandardMaterial({ color: 0x262626, metalness: 0.7, roughness: 0.35 });
	for (let r = 0; r < 9; r++) {
		const coil = new THREE.Mesh(new THREE.TorusGeometry(0.008, 0.0018, 6, 10), wireMat);
		coil.position.set(-0.098, 0, -0.105 + r * 0.026);
		seikaiGroup.add(coil);
	}
	coffeeTable.add(seikaiGroup);

	// (c) Brown Leather Wallet + Navy Casio Digital Watch (front-left)
	const wallet = new THREE.Mesh(
		new THREE.BoxGeometry(0.11, 0.02, 0.095),
		new THREE.MeshStandardMaterial({ color: 0x4b3324, roughness: 0.72, metalness: 0.05 })
	);
	wallet.position.set(-0.52, topY + 0.01, 0.21);
	wallet.rotation.y = 0.32;
	coffeeTable.add(wallet);

	const watch = new THREE.Group();
	watch.position.set(-0.37, topY + 0.006, 0.23);
	watch.rotation.y = 1.25;
	const navyStrapMat = new THREE.MeshStandardMaterial({ color: 0x23314d, roughness: 0.65 });
	const watchStrap = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.005, 0.19), navyStrapMat);
	watch.add(watchStrap);
	const watchCase = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.012, 0.042), navyStrapMat);
	watchCase.position.y = 0.004;
	watch.add(watchCase);
	const watchLcd = new THREE.Mesh(
		new THREE.PlaneGeometry(0.024, 0.02),
		new THREE.MeshBasicMaterial({ color: 0x9fa89a })
	);
	watchLcd.rotation.x = -Math.PI / 2;
	watchLcd.position.y = 0.0106;
	watch.add(watchLcd);
	coffeeTable.add(watch);

	// (d) Yellow Oil Pastel Box (12 colorful sticks) + Scattered Water Colour Pens + Inhaler (center)
	const pastelBox = new THREE.Group();
	pastelBox.position.set(-0.04, topY + 0.012, 0.14);
	pastelBox.rotation.y = -0.26;

	const boxOuter = new THREE.Mesh(
		new THREE.BoxGeometry(0.125, 0.022, 0.22),
		new THREE.MeshStandardMaterial({ color: 0xe6b422, roughness: 0.65 })
	);
	pastelBox.add(boxOuter);

	const boxTray = new THREE.Mesh(
		new THREE.BoxGeometry(0.112, 0.016, 0.206),
		new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.85 })
	);
	boxTray.position.y = 0.005;
	pastelBox.add(boxTray);

	const pastelColors = [
		0xf2c929, 0x228be6, 0x1e1e1e, 0xb87342, 0xd9483b, 0x7c3636,
		0x74b84a, 0xf2f0eb, 0x1c7ed6, 0xf08c69, 0xe64965, 0x2b8a5c
	];
	pastelColors.forEach((col, idx) => {
		const stick = new THREE.Mesh(
			new THREE.CylinderGeometry(0.0055, 0.0055, 0.088, 8),
			new THREE.MeshStandardMaterial({ color: col, roughness: 0.72 })
		);
		stick.rotation.z = Math.PI / 2;
		stick.position.set(0, 0.013, -0.088 + idx * 0.016);
		pastelBox.add(stick);
	});
	coffeeTable.add(pastelBox);

	// Scattered Master Art Water Colour Pens
	const markerSpecs: Array<[number, number, number, number]> = [
		[0.11, 0.08, 0.42, 0xd63333],
		[0.15, 0.14, 0.25, 0x2856b8],
		[0.09, 0.21, -0.55, 0x7a5436],
		[0.17, 0.22, 0.75, 0x1d9491]
	];
	for (const [mx, mz, mrot, mcol] of markerSpecs) {
		const pen = new THREE.Group();
		pen.position.set(mx, topY + 0.006, mz);
		pen.rotation.y = mrot;
		const penBody = new THREE.Mesh(
			new THREE.CylinderGeometry(0.005, 0.005, 0.12, 8),
			new THREE.MeshStandardMaterial({ color: 0xedeae4, roughness: 0.5 })
		);
		penBody.rotation.z = Math.PI / 2;
		pen.add(penBody);
		const penCap = new THREE.Mesh(
			new THREE.CylinderGeometry(0.006, 0.006, 0.042, 8),
			new THREE.MeshStandardMaterial({ color: mcol, roughness: 0.45 })
		);
		penCap.rotation.z = Math.PI / 2;
		penCap.position.x = 0.048;
		pen.add(penCap);
		coffeeTable.add(pen);
	}

	// Tiny green-white Thai nasal inhaler
	const inhaler = new THREE.Mesh(
		new THREE.CylinderGeometry(0.0075, 0.0075, 0.056, 10),
		new THREE.MeshStandardMaterial({ color: 0xf4f6f4, roughness: 0.45 })
	);
	inhaler.rotation.z = Math.PI / 2;
	inhaler.rotation.y = 0.6;
	inhaler.position.set(0.06, topY + 0.0075, 0.02);
	coffeeTable.add(inhaler);

	// (e) Lime-Green & Black Giiker Handheld Gadget with Bright Orange Rotary Knob
	const giiker = new THREE.Group();
	giiker.position.set(0.24, topY + 0.011, -0.08);
	giiker.rotation.y = -0.38;

	const giikerShell = new THREE.Mesh(
		new THREE.BoxGeometry(0.096, 0.02, 0.132),
		new THREE.MeshStandardMaterial({ color: 0x9ec454, roughness: 0.55 })
	);
	giiker.add(giikerShell);

	const giikerPad = new THREE.Mesh(
		new THREE.BoxGeometry(0.082, 0.005, 0.086),
		new THREE.MeshStandardMaterial({ color: 0x1b1b1e, roughness: 0.68 })
	);
	giikerPad.position.set(0, 0.011, 0.016);
	giiker.add(giikerPad);

	const orangeKnob = new THREE.Mesh(
		new THREE.CylinderGeometry(0.014, 0.015, 0.018, 14),
		new THREE.MeshStandardMaterial({ color: 0xf25222, roughness: 0.42 })
	);
	orangeKnob.position.set(-0.024, 0.018, -0.042);
	giiker.add(orangeKnob);
	coffeeTable.add(giiker);

	// (f) Two Burmese Books casually stacked on the right side of the glass table
	const zenBookTex = createZenBookTexture(THREE);
	const yellowBookTex = createYellowComicBookTexture(THREE);

	const zenBook = new THREE.Mesh(
		new THREE.BoxGeometry(0.155, 0.022, 0.22),
		[
			pageSideMat,
			pageSideMat,
			new THREE.MeshStandardMaterial({ map: zenBookTex, roughness: 0.8 }),
			pageSideMat,
			pageSideMat,
			pageSideMat
		]
	);
	zenBook.position.set(0.46, topY + 0.011, 0.06);
	zenBook.rotation.y = -0.14;
	coffeeTable.add(zenBook);

	const yellowBook = new THREE.Mesh(
		new THREE.BoxGeometry(0.145, 0.016, 0.205),
		[
			pageSideMat,
			pageSideMat,
			new THREE.MeshStandardMaterial({ map: yellowBookTex, roughness: 0.82 }),
			pageSideMat,
			pageSideMat,
			pageSideMat
		]
	);
	yellowBook.position.set(0.44, topY + 0.03, 0.04);
	yellowBook.rotation.y = 0.28;
	coffeeTable.add(yellowBook);

	group.add(coffeeTable);
	addShadow(ctX, ctZ, ctW + 0.25, ctD + 0.25, 0, 0.44);
	obstacles.push({
		minX: ctX - ctW / 2 - 0.18,
		maxX: ctX + ctW / 2 + 0.18,
		minZ: ctZ - ctD / 2 - 0.18,
		maxZ: ctZ + ctD / 2 + 0.18
	});

	// -------------------------------------------------------------------------
	// 13. Small Autonomous Robot Vacuum Cleaner roaming the studio floor!
	// -------------------------------------------------------------------------
	const vac = new THREE.Group();
	vac.position.set(1.2, 0, -0.6);

	const vacBodyMat = new THREE.MeshStandardMaterial({
		color: 0x26282c,
		roughness: 0.38,
		metalness: 0.32
	});
	const vacTopMat = new THREE.MeshStandardMaterial({
		color: 0x35383e,
		roughness: 0.3,
		metalness: 0.4
	});

	const vacBase = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.056, 26), vacBodyMat);
	vacBase.position.y = 0.034;
	vac.add(vacBase);

	const vacTopDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.165, 0.012, 26), vacTopMat);
	vacTopDisc.position.y = 0.064;
	vac.add(vacTopDisc);

	// Raised LiDAR sensor turret
	const lidar = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.052, 0.024, 18), vacBodyMat);
	lidar.position.set(0, 0.08, -0.02);
	vac.add(lidar);

	// Glowing cyan power/active ring LED on top
	const vacLed = new THREE.Mesh(
		new THREE.TorusGeometry(0.022, 0.004, 8, 18),
		new THREE.MeshBasicMaterial({ color: 0x45e8c8 })
	);
	vacLed.rotation.x = Math.PI / 2;
	vacLed.position.set(0, 0.072, 0.075);
	vac.add(vacLed);

	// Spinning 3-prong side sweeper brush
	const sideBrush = new THREE.Group();
	sideBrush.position.set(0.12, 0.01, 0.1);
	const prongMat = new THREE.MeshStandardMaterial({ color: 0xc2c6cc, roughness: 0.6 });
	for (let p = 0; p < 3; p++) {
		const prong = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.004, 0.007), prongMat);
		prong.rotation.y = (p / 3) * Math.PI * 2;
		sideBrush.add(prong);
	}
	vac.add(sideBrush);

	// Soft shadow disc that travels with the robot vacuum
	const vacShadow = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 0.48), contactShadowMat);
	vacShadow.rotation.x = -Math.PI / 2;
	vacShadow.position.y = 0.005;
	vac.add(vacShadow);

	group.add(vac);

	// -------------------------------------------------------------------------
	// 14. Padauk Studio Rolling Companion Droid (reusable component)
	// -------------------------------------------------------------------------
	const droidCtrl = createPadaukDroid(THREE, { radius: 0.24, shadowMaterial: contactShadowMat });
	const droid = droidCtrl.group;
	droid.position.set(-0.35, 0, -0.75);
	group.add(droid);

	// Autonomous rolling droid navigation & lively head-tracking state
	let droidX = -0.35;
	let droidZ = -0.75;
	let droidAngle = 0.4;
	let droidTargetAngle = 0.4;
	let droidTurnCooldown = 0;
	let droidPauseTimer = 0;
	let droidNextPauseAt = 5.5;
	let droidHeadLookOffset = 0;
	let droidHeadLookTarget = 0;
	let droidSpeed = 0;
	let droidDancing = false;

	const toggleDroidDance = (): boolean => {
		droidDancing = !droidDancing;
		droidCtrl.triggerExcitedHop();
		return droidDancing;
	};

	const isBlockedForDroid = (nx: number, nz: number) => {
		const pad = 0.32;
		if (
			nx < ROOM_BOUNDS.minX + pad ||
			nx > ROOM_BOUNDS.maxX - pad ||
			nz < ROOM_BOUNDS.minZ + pad ||
			nz > ROOM_BOUNDS.maxZ - pad
		) {
			return true;
		}
		for (const b of obstacles) {
			if (nx > b.minX - 0.24 && nx < b.maxX + 0.24 && nz > b.minZ - 0.24 && nz < b.maxZ + 0.24) {
				return true;
			}
		}
		// Keep polite clearance from the robot vacuum
		if (Math.hypot(nx - vacX, nz - vacZ) < 0.56) {
			return true;
		}
		return false;
	};

	// Autonomous vacuum wandering state
	let vacX = 1.2;
	let vacZ = -0.6;
	let vacAngle = 0.85;
	let vacTargetAngle = 0.85;
	let vacTurnCooldown = 0;

	const isBlockedForVac = (nx: number, nz: number) => {
		const pad = 0.22;
		if (
			nx < ROOM_BOUNDS.minX + pad ||
			nx > ROOM_BOUNDS.maxX - pad ||
			nz < ROOM_BOUNDS.minZ + pad ||
			nz > ROOM_BOUNDS.maxZ - pad
		) {
			return true;
		}
		for (const b of obstacles) {
			if (nx > b.minX - 0.12 && nx < b.maxX + 0.12 && nz > b.minZ - 0.12 && nz < b.maxZ + 0.12) {
				return true;
			}
		}
		return false;
	};

	const updateProps = (elapsedSec: number, dt: number, beatLevel = 0, isMusicPlaying = false) => {
		// Spin side brush & smoothly roam around the studio floor
		sideBrush.rotation.y += dt * 9.5;

		vacTurnCooldown = Math.max(0, vacTurnCooldown - dt);
		const speed = 0.36;
		const nextX = vacX + Math.sin(vacAngle) * speed * dt;
		const nextZ = vacZ + Math.cos(vacAngle) * speed * dt;

		if (isBlockedForVac(nextX, nextZ)) {
			if (vacTurnCooldown <= 0) {
				vacTargetAngle = vacAngle + 1.65 + Math.random() * 1.4;
				vacTurnCooldown = 0.65;
			}
		} else {
			vacX = nextX;
			vacZ = nextZ;
		}

		// Smooth yaw turn
		let diff = ((vacTargetAngle - vacAngle + Math.PI) % (Math.PI * 2)) - Math.PI;
		if (diff < -Math.PI) diff += Math.PI * 2;
		vacAngle += diff * Math.min(1, dt * 4.5);

		vac.position.set(vacX, 0, vacZ);
		vac.rotation.y = vacAngle;

		// Padauk Rolling Droid: either Lofi Beat Dancing or autonomous studio roaming
		droidTurnCooldown = Math.max(0, droidTurnCooldown - dt);
		const activelyDancing = droidDancing && isMusicPlaying;
		if (activelyDancing) {
			droidSpeed += (0 - droidSpeed) * Math.min(1, dt * 6);
			// Face cheerfully toward the center/viewer while grooving to the Lofi beat
			droidTargetAngle = Math.atan2(0 - droidX, 1.5 - droidZ);
			droidHeadLookTarget = 0;
		} else if (droidPauseTimer > 0) {
			droidPauseTimer -= dt;
			droidSpeed += (0 - droidSpeed) * Math.min(1, dt * 6);
			// Look curiously left and right while paused
			if (Math.floor((elapsedSec - dt) * 1.4) !== Math.floor(elapsedSec * 1.4)) {
				droidHeadLookTarget = (Math.random() - 0.5) * 1.3;
			}
			if (droidPauseTimer <= 0) {
				droidTargetAngle = droidAngle + (Math.random() - 0.5) * 2.1;
				droidHeadLookTarget = 0;
				droidNextPauseAt = elapsedSec + 5 + Math.random() * 5;
			}
		} else {
			if (elapsedSec > droidNextPauseAt) {
				droidPauseTimer = 1.4 + Math.random() * 1.2;
			} else {
				const targetSpeed = 0.52;
				droidSpeed += (targetSpeed - droidSpeed) * Math.min(1, dt * 3.5);
				const nextDX = droidX + Math.sin(droidAngle) * droidSpeed * dt;
				const nextDZ = droidZ + Math.cos(droidAngle) * droidSpeed * dt;
				if (isBlockedForDroid(nextDX, nextDZ)) {
					droidSpeed *= 0.25;
					if (droidTurnCooldown <= 0) {
						droidTargetAngle = droidAngle + 1.55 + Math.random() * 1.5;
						droidTurnCooldown = 0.55;
					}
				} else {
					droidX = nextDX;
					droidZ = nextDZ;
				}
			}
		}

		// Smooth steering yaw
		let dDiff = ((droidTargetAngle - droidAngle + Math.PI) % (Math.PI * 2)) - Math.PI;
		if (dDiff < -Math.PI) dDiff += Math.PI * 2;
		droidAngle += dDiff * Math.min(1, dt * 4.2);

		// Expressive magnetic head & no-slip sphere rolling via reusable droid controller
		droidHeadLookOffset += (droidHeadLookTarget - droidHeadLookOffset) * Math.min(1, dt * 5);
		droidCtrl.update({
			x: droidX,
			z: droidZ,
			headingAngle: droidAngle,
			speed: droidSpeed,
			turnDelta: dDiff,
			headLookOffset: droidHeadLookOffset,
			danceBeat: beatLevel,
			isDancing: activelyDancing,
			elapsedSec,
			dt
		});

		// Subtle JBL passive bass radiator pulse (powered-on look)
		const bass = Math.sin(elapsedSec * 7.5) * 0.0022;
		for (const rad of jblRadiators) {
			const side = (rad.userData.side as number) ?? 1;
			rad.position.x = side * (0.106 + bass);
		}
	};

	// Merge static furniture & prop meshes that share a material (keeping interactive/animated objects separate)
	mergeStaticMeshes(THREE, group, [blankCanvas, vac, droid, ...jblRadiators]);

	return {
		group,
		obstacles,
		blankCanvasMesh: blankCanvas,
		droidHitTarget: droidCtrl.hitTarget,
		toggleDroidDance,
		setPendantLightOn,
		updateProps
	};
}
