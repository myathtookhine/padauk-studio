import { ROOM_BOUNDS } from './room';
import type { ObstacleAABB } from './props';

export const EYE_HEIGHT = 1.56;
export const MIN_PITCH = -0.72; // ~-41 deg (look down at floor paintings)
export const MAX_PITCH = 0.56; // ~+32 deg (look up at sunlit window)

export interface NavState {
	x: number;
	y: number;
	z: number;
	yaw: number;
	pitch: number;
	targetX: number;
	targetY: number;
	targetZ: number;
	targetYaw: number;
	targetPitch: number;
}

/**
 * Creates the initial loading camera pose tailored for desktop wide vs mobile portrait views.
 * - Desktop: south-east corner framing worktable (right), easel & Kalaw window (center),
 *   and glass coffee table / laptop desk (lower-left foreground).
 * - Mobile portrait: closer diagonal framing pendant lamp, easel, laptop desk + soundbox,
 *   and the left side of the Kalaw window.
 */
export function createInitialNavState(isPortraitMobile = false): NavState {
	if (isPortraitMobile) {
		return {
			x: 1.55,
			y: EYE_HEIGHT,
			z: 2.35,
			yaw: 0.42,
			pitch: -0.02,
			targetX: 1.55,
			targetY: EYE_HEIGHT,
			targetZ: 2.35,
			targetYaw: 0.42,
			targetPitch: -0.02
		};
	}

	return {
		x: 2.45,
		y: EYE_HEIGHT,
		z: 3.05,
		yaw: 0.38,
		pitch: -0.05,
		targetX: 2.45,
		targetY: EYE_HEIGHT,
		targetZ: 3.05,
		targetYaw: 0.38,
		targetPitch: -0.05
	};
}

/** Clamps XZ position to room walls and slides smoothly around furniture AABBs. */
export function resolveStudioCollision(
	rawX: number,
	rawZ: number,
	obstacles: ObstacleAABB[]
): { x: number; z: number } {
	let x = Math.max(ROOM_BOUNDS.minX, Math.min(ROOM_BOUNDS.maxX, rawX));
	let z = Math.max(ROOM_BOUNDS.minZ, Math.min(ROOM_BOUNDS.maxZ, rawZ));

	for (const box of obstacles) {
		if (x > box.minX && x < box.maxX && z > box.minZ && z < box.maxZ) {
			const penLeft = Math.abs(x - box.minX);
			const penRight = Math.abs(box.maxX - x);
			const penTop = Math.abs(z - box.minZ);
			const penBottom = Math.abs(box.maxZ - z);
			const minPen = Math.min(penLeft, penRight, penTop, penBottom);

			if (minPen === penLeft) x = box.minX;
			else if (minPen === penRight) x = box.maxX;
			else if (minPen === penTop) z = box.minZ;
			else z = box.maxZ;
		}
	}

	return {
		x: Math.max(ROOM_BOUNDS.minX, Math.min(ROOM_BOUNDS.maxX, x)),
		z: Math.max(ROOM_BOUNDS.minZ, Math.min(ROOM_BOUNDS.maxZ, z))
	};
}

/** Moves the target walk position forward/backward along horizontal look direction. */
export function stepForward(
	nav: NavState,
	distance: number,
	obstacles: ObstacleAABB[]
): void {
	const fx = -Math.sin(nav.targetYaw);
	const fz = -Math.cos(nav.targetYaw);
	const resolved = resolveStudioCollision(
		nav.targetX + fx * distance,
		nav.targetZ + fz * distance,
		obstacles
	);
	nav.targetX = resolved.x;
	nav.targetZ = resolved.z;
	nav.targetY = EYE_HEIGHT;
}

/** Moves the target walk position sideways (strafe right/left). */
export function stepStrafe(
	nav: NavState,
	distance: number,
	obstacles: ObstacleAABB[]
): void {
	const rx = Math.cos(nav.targetYaw);
	const rz = -Math.sin(nav.targetYaw);
	const resolved = resolveStudioCollision(
		nav.targetX + rx * distance,
		nav.targetZ + rz * distance,
		obstacles
	);
	nav.targetX = resolved.x;
	nav.targetZ = resolved.z;
	nav.targetY = EYE_HEIGHT;
}

/** Shortest angular interpolation helper for smooth 360° yaw transitions. */
export function lerpAngle(current: number, target: number, alpha: number): number {
	let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
	if (diff < -Math.PI) diff += Math.PI * 2;
	return current + diff * alpha;
}
