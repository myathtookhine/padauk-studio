export interface HallPathSample {
	x: number;
	z: number;
	/** Unit forward tangent along the walking direction (increasing u). */
	tx: number;
	tz: number;
	/** Unit outward normal (points toward the outer wall; -N points toward the inner wall). */
	nx: number;
	nz: number;
	/** Signed curvature (1 / radius). Positive on convex outer arcs, negative on inward concave bend. */
	curvature: number;
}

export interface HallPath {
	/** Total centerline perimeter in meters. */
	totalLength: number;
	/** Corridor full width in meters (outer wall at +halfWidth, inner wall at -halfWidth). */
	corridorWidth: number;
	halfWidth: number;
	/** Minimum radius of curvature across the entire loop (in meters). */
	minRadiusOfCurvature: number;
	/** Sample centerline position, tangent, outward normal, and signed curvature at normalized u. */
	sampleAtU: (u: number) => HallPathSample;
	/** Offset a centerline sample laterally (+ = toward outer wall, - = toward inner wall). */
	pointAtOffset: (u: number, lateralOffset: number) => { x: number; z: number; nx: number; nz: number; tx: number; tz: number };
	/** Shortest signed delta from uFrom to uTo on the periodic [0, 1) loop, in [-0.5, 0.5]. */
	shortestDeltaU: (uFrom: number, uTo: number) => number;
	/** Generate slot u positions with wider "hero spacing" through the inward concave bend. */
	generateSlotUs: (count: number, phaseOffset?: number) => number[];
}

export function wrapU(u: number): number {
	return ((u % 1) + 1) % 1;
}

export function shortestDeltaU(uFrom: number, uTo: number): number {
	let d = wrapU(uTo) - wrapU(uFrom);
	if (d > 0.5) d -= 1;
	if (d < -0.5) d += 1;
	return d;
}

/**
 * Analytic C-infinity closed kidney/bean loop matching a natural curved gallery hallway:
 * - u = 0 (phi = 0): wide sweeping outer arc (starting view)
 * - u = 0.5 (phi = PI): smooth inward concave feature alcove
 * - Minimum radius of curvature stays comfortably > 2x half corridor width so walls
 *   never pinch and flat painting frames sit cleanly without clipping.
 */
function evalRawCurve(phi: number, baseRadius: number): {
	x: number;
	z: number;
	dx: number;
	dz: number;
	ddx: number;
	ddz: number;
} {
	const a = 0.26;
	const b = 0.2;
	const c1 = Math.cos(phi);
	const s1 = Math.sin(phi);
	const c2 = Math.cos(2 * phi);
	const s2 = Math.sin(2 * phi);

	const r = baseRadius * (1 + a * c1 - b * c2);
	const dr = baseRadius * (-a * s1 + 2 * b * s2);
	const ddr = baseRadius * (-a * c1 + 4 * b * c2);

	// Trace in direction where increasing phi moves along (-sin(phi), -cos(phi)) -> outward normal = (-tz, tx)
	// Using x = r * cos(phi), z = -r * sin(phi):
	// At phi = 0: pos = (r, 0), tangent = (0, -1), outward normal (-tz, tx) = (+1, 0) ✓
	const x = r * c1;
	const z = -r * s1;

	const dx = dr * c1 - r * s1;
	const dz = -(dr * s1 + r * c1);

	const ddx = ddr * c1 - 2 * dr * s1 - r * c1;
	const ddz = -(ddr * s1 + 2 * dr * c1 - r * s1);

	return { x, z, dx, dz, ddx, ddz };
}

export function createHallPath(outerSlotCount: number, corridorWidth = 5.8): HallPath {
	// Target ~3.35m average spacing on outer wall so 36 slots -> ~120m perimeter
	const targetPerimeter = Math.max(114, outerSlotCount * 3.35);
	const rawSamples = 512;

	// Measure unit-radius perimeter first so we scale baseRadius cleanly to targetPerimeter
	const measurePerimeter = (radius: number): number => {
		let len = 0;
		let prev = evalRawCurve(0, radius);
		for (let i = 1; i <= rawSamples; i++) {
			const phi = (i / rawSamples) * Math.PI * 2;
			const curr = evalRawCurve(phi, radius);
			len += Math.hypot(curr.x - prev.x, curr.z - prev.z);
			prev = curr;
		}
		return len;
	};

	const unitPerimeter = measurePerimeter(1);
	const baseRadius = Math.max(17.5, targetPerimeter / unitPerimeter);

	// Build arc-length table for O(1) uniform-speed sampling
	const tableN = 512;
	const cumLen = new Float64Array(tableN + 1);
	const phis = new Float64Array(tableN + 1);
	const samples: HallPathSample[] = new Array(tableN + 1);

	let minRadiusOfCurvature = Infinity;
	let prevX = 0;
	let prevZ = 0;

	for (let i = 0; i <= tableN; i++) {
		const phi = (i / tableN) * Math.PI * 2;
		phis[i] = phi;
		const e = evalRawCurve(phi, baseRadius);
		const speed = Math.hypot(e.dx, e.dz);
		const tx = e.dx / speed;
		const tz = e.dz / speed;
		const nx = -tz;
		const nz = tx;

		// Signed curvature: positive on convex outer arcs, negative on inward concave bend
		// In (x, z) with z flipped (CCW in x,-z), cross = -(dx * ddz - dz * ddx)
		const cross = -(e.dx * e.ddz - e.dz * e.ddx);
		const curvature = cross / Math.pow(speed, 3);
		if (Math.abs(curvature) > 1e-6) {
			const rad = 1 / Math.abs(curvature);
			if (rad < minRadiusOfCurvature) minRadiusOfCurvature = rad;
		}

		samples[i] = { x: e.x, z: e.z, tx, tz, nx, nz, curvature };
		if (i > 0) {
			cumLen[i] = cumLen[i - 1] + Math.hypot(e.x - prevX, e.z - prevZ);
		}
		prevX = e.x;
		prevZ = e.z;
	}

	const totalLength = cumLen[tableN];
	const halfWidth = corridorWidth / 2;

	const sampleAtU = (rawU: number): HallPathSample => {
		const u = wrapU(rawU);
		const targetS = u * totalLength;

		// Binary search in cumLen
		let lo = 0;
		let hi = tableN;
		while (lo + 1 < hi) {
			const mid = (lo + hi) >> 1;
			if (cumLen[mid] <= targetS) lo = mid;
			else hi = mid;
		}

		const segLen = Math.max(1e-9, cumLen[hi] - cumLen[lo]);
		const t = (targetS - cumLen[lo]) / segLen;
		const a = samples[lo];
		const b = samples[hi];

		const x = a.x + (b.x - a.x) * t;
		const z = a.z + (b.z - a.z) * t;
		let tx = a.tx + (b.tx - a.tx) * t;
		let tz = a.tz + (b.tz - a.tz) * t;
		const tLen = Math.hypot(tx, tz) || 1;
		tx /= tLen;
		tz /= tLen;
		const nx = -tz;
		const nz = tx;
		const curvature = a.curvature + (b.curvature - a.curvature) * t;

		return { x, z, tx, tz, nx, nz, curvature };
	};

	const pointAtOffset = (u: number, lateralOffset: number) => {
		const s = sampleAtU(u);
		return {
			x: s.x + s.nx * lateralOffset,
			z: s.z + s.nz * lateralOffset,
			nx: s.nx,
			nz: s.nz,
			tx: s.tx,
			tz: s.tz
		};
	};

	/**
	 * Distributes `count` artworks around the closed loop with ~1.45x wider "hero spacing"
	 * through the inward concave feature alcove (where curvature < 0), while keeping
	 * even gallery pacing along the wide outer arc.
	 */
	const generateSlotUs = (count: number, phaseOffset = 0): number[] => {
		if (count <= 0) return [];
		const steps = 512;
		const cumWeight = new Float64Array(steps + 1);

		for (let i = 1; i <= steps; i++) {
			const uMid = (i - 0.5) / steps;
			const { curvature } = sampleAtU(uMid);
			// Lower density weight in concave inward bend => wider physical spacing between frames
			const concaveFactor = curvature < 0 ? Math.min(1, Math.abs(curvature) * 14) : 0;
			const densityWeight = 1 - 0.34 * concaveFactor;
			cumWeight[i] = cumWeight[i - 1] + densityWeight;
		}

		const totalW = cumWeight[steps];
		const result: number[] = [];

		for (let k = 0; k < count; k++) {
			const frac = wrapU((k + phaseOffset) / count);
			const targetW = frac * totalW;

			let lo = 0;
			let hi = steps;
			while (lo + 1 < hi) {
				const mid = (lo + hi) >> 1;
				if (cumWeight[mid] <= targetW) lo = mid;
				else hi = mid;
			}
			const span = Math.max(1e-9, cumWeight[hi] - cumWeight[lo]);
			const t = (targetW - cumWeight[lo]) / span;
			result.push(wrapU((lo + t) / steps));
		}

		return result;
	};

	return {
		totalLength,
		corridorWidth,
		halfWidth,
		minRadiusOfCurvature,
		sampleAtU,
		pointAtOffset,
		shortestDeltaU,
		generateSlotUs
	};
}
