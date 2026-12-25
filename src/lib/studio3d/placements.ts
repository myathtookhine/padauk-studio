import type * as ThreeTypes from 'three';
import type { Artwork } from '$types/studio';
import { ROOM_BOUNDS } from './room';
import { fitPaintingSize } from './sizing';

type THREEModule = typeof ThreeTypes;

export type PlacementKind = 'easel' | 'wall' | 'floor' | 'chair' | 'table' | 'shelf';

export interface StudioAnchor {
	kind: PlacementKind;
	x: number;
	y: number; // centerY if wall, bottomY if resting/leaning
	z: number;
	rotY: number;
	tiltX: number; // negative tilts top backward (leaning)
	maxDim: number;
	framed: boolean;
}

export interface StudioArtworkSlot {
	artwork: Artwork;
	kind: PlacementKind;
	mesh: ThreeTypes.Mesh;
	group: ThreeTypes.Group;
	pw: number;
	ph: number;
	worldCenter: ThreeTypes.Vector3;
	worldNormal: ThreeTypes.Vector3;
	resizeToDimensions: (imgW: number, imgH: number) => void;
}

/**
 * Curated organic placement anchors around the sunlit apartment studio.
 * Ordered so even a small collection (3–6 pieces) populates the hero easel,
 * walls, floor, chair, and worktable naturally.
 */
const STUDIO_ANCHORS: StudioAnchor[] = [
	// 1. Hero Easel near North sunlit window
	{ kind: 'easel', x: -0.95, y: 0.805, z: -2.14, rotY: 0.28, tiltX: -0.14, maxDim: 1.05, framed: false },
	// 2. Main West Wall — center salon piece
	{ kind: 'wall', x: -4.96, y: 1.68, z: -0.25, rotY: Math.PI / 2, tiltX: 0, maxDim: 1.48, framed: true },
	// 3. Wooden Chair seat (casual studio study)
	{ kind: 'chair', x: -2.41, y: 0.485, z: 1.62, rotY: 0.62, tiltX: -0.15, maxDim: 0.72, framed: false },
	// 4. West Wall — leaning on floor next to center piece
	{ kind: 'floor', x: -4.8, y: 0.01, z: 1.35, rotY: Math.PI / 2, tiltX: -0.15, maxDim: 1.08, framed: false },
	// 5. Artist Worktable — propped on tabletop
	{ kind: 'table', x: 4.5, y: 0.785, z: 0.35, rotY: -Math.PI / 2, tiltX: -0.14, maxDim: 0.64, framed: false },
	// 6. West Wall — North-side hung piece
	{ kind: 'wall', x: -4.96, y: 1.62, z: -2.25, rotY: Math.PI / 2, tiltX: 0, maxDim: 1.18, framed: true },
	// 7. South Wall — center hung piece
	{ kind: 'wall', x: 0.15, y: 1.68, z: 4.16, rotY: Math.PI, tiltX: 0, maxDim: 1.44, framed: true },
	// 8. East Picture Ledge above worktable (left)
	{ kind: 'shelf', x: 4.88, y: 1.585, z: -1.02, rotY: -Math.PI / 2, tiltX: -0.1, maxDim: 0.68, framed: true },
	// 9. South Wall — floor-leaning piece
	{ kind: 'floor', x: -1.55, y: 0.01, z: 3.98, rotY: Math.PI, tiltX: -0.15, maxDim: 1.06, framed: false },
	// 10. East Wall — South-side hung piece
	{ kind: 'wall', x: 4.96, y: 1.66, z: 2.05, rotY: -Math.PI / 2, tiltX: 0, maxDim: 1.28, framed: true },
	// 11. North Wall — right of window
	{ kind: 'wall', x: 2.95, y: 1.66, z: -4.16, rotY: 0, tiltX: 0, maxDim: 1.12, framed: true },
	// 12. West Wall — South-side hung piece
	{ kind: 'wall', x: -4.96, y: 1.64, z: 2.7, rotY: Math.PI / 2, tiltX: 0, maxDim: 1.14, framed: true },
	// 13. East Picture Ledge above worktable (right)
	{ kind: 'shelf', x: 4.88, y: 1.585, z: -0.05, rotY: -Math.PI / 2, tiltX: -0.1, maxDim: 0.62, framed: false },
	// 14. South Wall — East-side hung piece
	{ kind: 'wall', x: 2.55, y: 1.64, z: 4.16, rotY: Math.PI, tiltX: 0, maxDim: 1.2, framed: true },
	// 15. South Wall — West-side hung piece
	{ kind: 'wall', x: -2.85, y: 1.62, z: 4.16, rotY: Math.PI, tiltX: 0, maxDim: 1.12, framed: true },
	// 16. East Wall — South floor-leaning canvas
	{ kind: 'floor', x: 4.78, y: 0.01, z: 3.2, rotY: -Math.PI / 2, tiltX: -0.15, maxDim: 0.96, framed: false },
	// 17. East Wall — North-side hung piece (clear of laptop desk & plant)
	{ kind: 'wall', x: 4.96, y: 1.66, z: -2.3, rotY: -Math.PI / 2, tiltX: 0, maxDim: 1.02, framed: true },
	// 18. West Wall — North floor-leaning canvas
	{ kind: 'floor', x: -4.78, y: 0.01, z: -3.25, rotY: Math.PI / 2, tiltX: -0.15, maxDim: 0.92, framed: false }
];

export const MAX_STUDIO_ARTWORKS = STUDIO_ANCHORS.length;

export function getStudioAnchors(): readonly StudioAnchor[] {
	return STUDIO_ANCHORS;
}

/**
 * Selects up to MAX_STUDIO_ARTWORKS (18) artworks for the Home Studio in existing order.
 * If `pinnedArtworkId` (e.g. returning from detail page or last viewed) is outside the
 * first 18, it is placed into the last slot so return navigation still lands on it.
 */
export function selectStudioArtworks(
	artworks: Artwork[],
	pinnedArtworkId?: string | null
): Artwork[] {
	if (artworks.length <= MAX_STUDIO_ARTWORKS) {
		return artworks.slice();
	}

	const selected = artworks.slice(0, MAX_STUDIO_ARTWORKS);
	if (pinnedArtworkId && !selected.some((art) => art.id === pinnedArtworkId)) {
		const pinned = artworks.find((art) => art.id === pinnedArtworkId);
		if (pinned) {
			selected[MAX_STUDIO_ARTWORKS - 1] = pinned;
		}
	}
	return selected;
}

export interface BuiltArtworks {
	group: ThreeTypes.Group;
	slots: StudioArtworkSlot[];
	raycastTargets: ThreeTypes.Object3D[];
	materialsByArtworkId: Map<string, ThreeTypes.MeshStandardMaterial>;
}

/**
 * Places up to 18 published artworks organically throughout the Home Studio
 * (easel, walls, floor-leaning, chair, worktable, picture ledge).
 * No text plaques or metadata are rendered in 3D space.
 */
export function buildStudioArtworks(
	THREE: THREEModule,
	artworks: Artwork[],
	pinnedArtworkId?: string | null
): BuiltArtworks {
	const group = new THREE.Group();
	group.name = 'HomeStudioArtworks';

	const slots: StudioArtworkSlot[] = [];
	const raycastTargets: ThreeTypes.Object3D[] = [];
	const materialsByArtworkId = new Map<string, ThreeTypes.MeshStandardMaterial>();

	const canvasEdgeMat = new THREE.MeshStandardMaterial({
		color: 0xe6dfd2,
		roughness: 0.9
	});
	const woodFrameMat = new THREE.MeshStandardMaterial({
		color: 0x5c4028,
		roughness: 0.62,
		metalness: 0.04
	});
	const backingMat = new THREE.MeshStandardMaterial({
		color: 0x3b2c20,
		roughness: 0.88
	});
	const hitPadMat = new THREE.MeshBasicMaterial({
		transparent: true,
		opacity: 0,
		depthWrite: false
	});

	const placedArtworks = selectStudioArtworks(artworks, pinnedArtworkId);

	placedArtworks.forEach((artwork, index) => {
		const anchor = STUDIO_ANCHORS[index];
		const img = artwork.images?.[0];
		const initialDims = fitPaintingSize(img?.width, img?.height, anchor.maxDim, anchor.maxDim);
		let pw = initialDims.pw;
		let ph = initialDims.ph;
		const depth = anchor.framed ? 0.042 : 0.034;
		const frameBorder = 0.042;

		const artGroup = new THREE.Group();
		artGroup.position.set(anchor.x, anchor.y, anchor.z);
		artGroup.rotation.y = anchor.rotY;

		// Inner pivot handles tilt cleanly around bottom edge for leaning pieces
		const tiltPivot = new THREE.Group();
		tiltPivot.rotation.x = anchor.tiltX;

		const getLocalCenterY = (h: number) => (anchor.kind === 'wall' ? 0 : h / 2);
		const localCenterY = getLocalCenterY(ph);

		// Stretched canvas body / slim studio frame
		const bodyMesh = anchor.framed
			? new THREE.Mesh(
					new THREE.BoxGeometry(pw + frameBorder * 2, ph + frameBorder * 2, depth),
					woodFrameMat
				)
			: new THREE.Mesh(
					new THREE.BoxGeometry(pw, ph, depth),
					[canvasEdgeMat, canvasEdgeMat, canvasEdgeMat, canvasEdgeMat, canvasEdgeMat, backingMat]
				);
		bodyMesh.position.set(0, localCenterY, depth / 2);
		tiltPivot.add(bodyMesh);

		// Artwork image plane (MeshStandardMaterial responds naturally to the cozy lamp-lit room)
		const artMat = new THREE.MeshStandardMaterial({
			color: 0x342f2a,
			roughness: 0.78,
			metalness: 0.02
		});
		materialsByArtworkId.set(artwork.id, artMat);

		const artMesh = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), artMat);
		artMesh.position.set(0, localCenterY, depth + 0.003);
		tiltPivot.add(artMesh);

		// Comfortable invisible tap target so thin panoramic/strip paintings stay easy to tap
		const hitMesh = new THREE.Mesh(
			new THREE.PlaneGeometry(initialDims.hitW, initialDims.hitH),
			hitPadMat
		);
		hitMesh.position.set(0, localCenterY, depth + 0.005);
		tiltPivot.add(hitMesh);

		artGroup.add(tiltPivot);
		group.add(artGroup);

		// Compute exact world center & outward normal for perpendicular zoom-in focus
		const worldCenter = new THREE.Vector3();
		const worldNormal = new THREE.Vector3(0, 0, 1);
		const worldQuat = new THREE.Quaternion();

		const syncWorldPose = () => {
			artGroup.updateMatrixWorld(true);
			artMesh.getWorldPosition(worldCenter);
			worldNormal.set(0, 0, 1);
			artMesh.getWorldQuaternion(worldQuat);
			worldNormal.applyQuaternion(worldQuat).normalize();
		};
		syncWorldPose();

		const slot: StudioArtworkSlot = {
			artwork,
			kind: anchor.kind,
			mesh: artMesh,
			group: artGroup,
			pw,
			ph,
			worldCenter,
			worldNormal,
			resizeToDimensions(imgW: number, imgH: number) {
				const next = fitPaintingSize(imgW, imgH, anchor.maxDim, anchor.maxDim);
				pw = next.pw;
				ph = next.ph;
				slot.pw = pw;
				slot.ph = ph;

				const nextCenterY = getLocalCenterY(ph);

				bodyMesh.geometry.dispose();
				bodyMesh.geometry = anchor.framed
					? new THREE.BoxGeometry(pw + frameBorder * 2, ph + frameBorder * 2, depth)
					: new THREE.BoxGeometry(pw, ph, depth);
				bodyMesh.position.y = nextCenterY;

				artMesh.geometry.dispose();
				artMesh.geometry = new THREE.PlaneGeometry(pw, ph);
				artMesh.position.y = nextCenterY;

				hitMesh.geometry.dispose();
				hitMesh.geometry = new THREE.PlaneGeometry(next.hitW, next.hitH);
				hitMesh.position.y = nextCenterY;

				syncWorldPose();
			}
		};

		artMesh.userData.slot = slot;
		hitMesh.userData.slot = slot;
		raycastTargets.push(artMesh, hitMesh);
		slots.push(slot);
	});

	return { group, slots, raycastTargets, materialsByArtworkId };
}

/**
 * Computes an ideal camera position and yaw/pitch to zoom cleanly into a clicked painting,
 * taking viewport aspect ratio and room boundaries into account.
 */
export function computeFocusPose(
	slot: StudioArtworkSlot,
	fovDeg: number,
	viewportAspect: number
): { x: number; y: number; z: number; yaw: number; pitch: number } {
	const vFov = (fovDeg * Math.PI) / 180;
	const hFov = 2 * Math.atan(Math.tan(vFov / 2) * Math.max(0.45, viewportAspect));

	// Frame painting with comfortable studio breathing room
	const padFactor = viewportAspect < 0.85 ? 0.78 : 0.72;
	const distV = slot.ph / (2 * Math.tan(vFov / 2) * padFactor);
	const distH = slot.pw / (2 * Math.tan(hFov / 2) * padFactor);
	const dist = Math.max(0.85, Math.min(2.6, Math.max(distV, distH)));

	const rawX = slot.worldCenter.x + slot.worldNormal.x * dist;
	const rawY = Math.max(0.65, Math.min(2.45, slot.worldCenter.y + slot.worldNormal.y * dist * 0.4));
	const rawZ = slot.worldCenter.z + slot.worldNormal.z * dist;

	const x = Math.max(ROOM_BOUNDS.minX, Math.min(ROOM_BOUNDS.maxX, rawX));
	const z = Math.max(ROOM_BOUNDS.minZ, Math.min(ROOM_BOUNDS.maxZ, rawZ));

	// Compute yaw & pitch from (x, rawY, z) looking at slot.worldCenter
	const dx = slot.worldCenter.x - x;
	const dy = slot.worldCenter.y - rawY;
	const dz = slot.worldCenter.z - z;
	const horiz = Math.max(0.001, Math.hypot(dx, dz));

	const yaw = Math.atan2(-dx, -dz);
	const pitch = Math.max(-0.68, Math.min(0.52, Math.atan2(dy, horiz)));

	return { x, y: rawY, z, yaw, pitch };
}
