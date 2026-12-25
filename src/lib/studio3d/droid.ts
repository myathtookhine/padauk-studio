import type * as ThreeTypes from 'three';
import {
	createContactShadowTexture,
	createDroidBodyTexture,
	createDroidHeadTexture,
	type DroidTheme
} from './textures';

type THREEModule = typeof ThreeTypes;

export interface PadaukDroidOptions {
	/** Sphere radius in meters (default: 0.24). */
	radius?: number;
	/** Visual finish matching its environment ('studio' warm ivory vs 'hall' dark graphite). */
	theme?: DroidTheme;
	/** Optional shared contact shadow material (if omitted, creates its own). */
	shadowMaterial?: ThreeTypes.MeshBasicMaterial;
}

export interface PadaukDroid {
	group: ThreeTypes.Group;
	body: ThreeTypes.Mesh;
	head: ThreeTypes.Group;
	/** Invisible click/tap target sphere for reliable raycasting. */
	hitTarget: ThreeTypes.Mesh;
	radius: number;
	/** Triggers an excited hop, 360° head spin, and golden eye flash. */
	triggerExcitedHop: () => void;
	/** Toggles the golden holographic spotlight beam projected from the main eye. */
	setSpotlightBeam: (active: boolean) => void;
	/**
	 * Updates droid position, physically accurate no-slip sphere rolling,
	 * and expressive gyro-stabilized magnetic dome head animation.
	 */
	update: (params: {
		x: number;
		z: number;
		headingAngle: number;
		speed: number;
		turnDelta: number;
		headLookOffset?: number;
		danceBeat?: number;
		isDancing?: boolean;
		elapsedSec: number;
		dt: number;
	}) => void;
	/** Disposes all GPU geometries, materials, and textures owned by this droid. */
	dispose: () => void;
}

/**
 * Reusable Padauk Studio Rolling Companion Droid:
 * - Spherical rolling body painted with a freshly randomized S3-inspired abstract artwork
 * - Gyro-stabilized magnetic dome head in Padauk Gold & satin ivory with dual antennas,
 *   glossy main optical eye + amber glint, secondary sensor, and curious glancing motion
 */
export function createPadaukDroid(THREE: THREEModule, options: PadaukDroidOptions = {}): PadaukDroid {
	const radius = options.radius ?? 0.24;
	const theme: DroidTheme = options.theme ?? 'studio';
	const isHall = theme === 'hall';
	const scale = radius / 0.24;

	const group = new THREE.Group();
	group.name = 'PadaukRollingDroid';

	const ownedTextures: ThreeTypes.Texture[] = [];
	const ownedMaterials: ThreeTypes.Material[] = [];
	const ownedGeometries: ThreeTypes.BufferGeometry[] = [];

	const trackGeo = <T extends ThreeTypes.BufferGeometry>(g: T): T => {
		ownedGeometries.push(g);
		return g;
	};
	const trackMat = <T extends ThreeTypes.Material>(m: T): T => {
		ownedMaterials.push(m);
		return m;
	};
	const trackTex = <T extends ThreeTypes.Texture>(t: T): T => {
		ownedTextures.push(t);
		return t;
	};

	const bodyTex = trackTex(createDroidBodyTexture(THREE, theme));
	const headTex = trackTex(createDroidHeadTexture(THREE, theme));

	const bodyMat = trackMat(
		new THREE.MeshStandardMaterial({
			map: bodyTex,
			color: isHall ? 0xd8d2c8 : 0xffffff,
			roughness: isHall ? 0.42 : 0.34,
			metalness: isHall ? 0.28 : 0.18
		})
	);
	const headMat = trackMat(
		new THREE.MeshStandardMaterial({
			map: headTex,
			color: isHall ? 0xd8d2c8 : 0xffffff,
			roughness: isHall ? 0.36 : 0.3,
			metalness: isHall ? 0.3 : 0.2
		})
	);
	const darkMetalMat = trackMat(
		new THREE.MeshStandardMaterial({
			color: 0x22201e,
			roughness: 0.35,
			metalness: 0.55
		})
	);
	const lensMat = trackMat(
		new THREE.MeshStandardMaterial({
			color: 0x0b0a0a,
			roughness: 0.08,
			metalness: 0.35
		})
	);
	const chromeMat = trackMat(
		new THREE.MeshStandardMaterial({
			color: 0xd4d0c8,
			roughness: 0.25,
			metalness: 0.72
		})
	);
	const pupilMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xffa62b }));

	// 1. Rolling spherical body
	const body = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(radius, 32, 24)), bodyMat);
	body.position.y = radius;
	group.add(body);

	// 2. Magnetic floating/turning dome head atop the sphere
	const head = new THREE.Group();
	const headBaseY = radius * 2 + 0.008 * scale;
	head.position.set(0, headBaseY, 0);
	head.scale.setScalar(scale);

	const headCollar = new THREE.Mesh(
		trackGeo(new THREE.CylinderGeometry(0.145, 0.122, 0.024, 28)),
		darkMetalMat
	);
	headCollar.position.y = 0.01;
	head.add(headCollar);

	const headDome = new THREE.Mesh(
		trackGeo(new THREE.SphereGeometry(0.146, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2)),
		headMat
	);
	headDome.position.y = 0.02;
	head.add(headDome);

	// Primary glossy camera eye (+Z is front of head)
	const eyeBezel = new THREE.Mesh(
		trackGeo(new THREE.CylinderGeometry(0.036, 0.04, 0.026, 20)),
		darkMetalMat
	);
	eyeBezel.rotation.x = Math.PI / 2 - 0.32;
	eyeBezel.position.set(0, 0.086, 0.124);
	head.add(eyeBezel);

	const eyeLens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.029, 18, 14)), lensMat);
	eyeLens.position.set(0, 0.089, 0.132);
	head.add(eyeLens);

	const eyePupil = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.011, 12, 10)), pupilMat);
	eyePupil.position.set(0.004, 0.093, 0.155);
	head.add(eyePupil);

	// Golden holographic spotlight beam projected from the main eye (used in Hallway Curator Tour mode)
	const beamMat = trackMat(
		new THREE.MeshBasicMaterial({
			color: 0xfab304,
			transparent: true,
			opacity: 0.16,
			depthWrite: false,
			side: THREE.DoubleSide
		})
	);
	const beamLen = 2.4;
	const beamGeo = trackGeo(new THREE.ConeGeometry(0.42, beamLen, 20, 1, true));
	// Orient cone tip at the eye pointing forward (+Z) and slightly upward toward the framed artwork
	beamGeo.translate(0, -beamLen / 2, 0);
	beamGeo.rotateX(-Math.PI / 2 - 0.28);
	const beamMesh = new THREE.Mesh(beamGeo, beamMat);
	beamMesh.position.set(0, 0.09, 0.155);
	beamMesh.visible = false;
	head.add(beamMesh);

	// Secondary holo-sensor lens (lower right)
	const subEyeBezel = new THREE.Mesh(
		trackGeo(new THREE.CylinderGeometry(0.019, 0.022, 0.02, 16)),
		darkMetalMat
	);
	subEyeBezel.rotation.x = Math.PI / 2 - 0.16;
	subEyeBezel.rotation.z = -0.35;
	subEyeBezel.position.set(0.058, 0.056, 0.128);
	head.add(subEyeBezel);

	const subEyeLens = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.014, 14, 10)), lensMat);
	subEyeLens.position.set(0.061, 0.058, 0.136);
	head.add(subEyeLens);

	// Small chrome status ring below main eye
	const chinPort = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.011, 0.0026, 8, 18)), chromeMat);
	chinPort.position.set(0, 0.044, 0.143);
	head.add(chinPort);

	// Dual slim antennas
	const tallAntenna = new THREE.Mesh(
		trackGeo(new THREE.CylinderGeometry(0.0026, 0.0036, 0.165, 8)),
		chromeMat
	);
	tallAntenna.position.set(0.022, 0.23, -0.025);
	head.add(tallAntenna);

	const tallAntennaTip = new THREE.Mesh(
		trackGeo(new THREE.CylinderGeometry(0.0038, 0.0038, 0.018, 8)),
		darkMetalMat
	);
	tallAntennaTip.position.set(0.022, 0.312, -0.025);
	head.add(tallAntennaTip);

	const shortAntenna = new THREE.Mesh(
		trackGeo(new THREE.CylinderGeometry(0.002, 0.0026, 0.095, 8)),
		chromeMat
	);
	shortAntenna.position.set(-0.018, 0.198, -0.018);
	head.add(shortAntenna);

	group.add(head);

	// 3. Grounded shadow disc under the rolling sphere
	let shadowMat = options.shadowMaterial;
	if (!shadowMat) {
		const shadowTex = trackTex(createContactShadowTexture(THREE));
		shadowMat = trackMat(
			new THREE.MeshBasicMaterial({
				map: shadowTex,
				transparent: true,
				opacity: 0.62,
				depthWrite: false
			})
		);
	}
	const shadow = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(radius * 2.58, radius * 2.58)), shadowMat);
	shadow.rotation.x = -Math.PI / 2;
	shadow.position.y = 0.006;
	group.add(shadow);

	// 4. Invisible generous click/tap hit sphere covering body + head
	const hitMat = trackMat(
		new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
	);
	const hitTarget = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(radius * 1.55, 14, 10)), hitMat);
	hitTarget.position.y = radius * 1.35;
	hitTarget.userData.isPadaukDroid = true;
	group.add(hitTarget);

	let hasPrevPos = false;
	let prevX = 0;
	let prevZ = 0;
	let hopTimer = 0;
	let hopHeight = 0.11;
	let hopSpinDir = 1;
	let beamActive = false;
	const HOP_DURATION = 0.52;
	const rollAxis = new THREE.Vector3();

	const triggerExcitedHop = () => {
		hopTimer = HOP_DURATION;
		hopHeight = 0.09 + Math.random() * 0.09;
		hopSpinDir = Math.random() < 0.5 ? 1 : -1;
	};

	const setSpotlightBeam = (active: boolean) => {
		beamActive = active;
		beamMesh.visible = active;
	};

	const update: PadaukDroid['update'] = ({
		x,
		z,
		headingAngle,
		speed,
		turnDelta,
		headLookOffset = 0,
		danceBeat = 0,
		isDancing = false,
		elapsedSec,
		dt
	}) => {
		if (hasPrevPos) {
			const dx = x - prevX;
			const dz = z - prevZ;
			const stepDist = Math.hypot(dx, dz);
			if (stepDist > 0.00005) {
				// No-slip rolling axis perpendicular to actual displacement vector (dx, 0, dz)
				rollAxis.set(dz / stepDist, 0, -dx / stepDist).normalize();
				body.rotateOnWorldAxis(rollAxis, stepDist / radius);
			}
		}
		prevX = x;
		prevZ = z;
		hasPrevPos = true;

		// Excited hop + 360° celebratory head spin
		let hopLift = 0;
		let hopSpin = 0;
		if (hopTimer > 0) {
			hopTimer = Math.max(0, hopTimer - dt);
			const p = 1 - hopTimer / HOP_DURATION;
			hopLift = Math.sin(p * Math.PI) * hopHeight * scale;
			hopSpin = p * Math.PI * 2 * hopSpinDir;
		}

		// Lofi dance groove (rhythmic head bob, playful side rock, gentle body sway & glowing eye pulse)
		const beat = isDancing ? Math.max(0, Math.min(1, danceBeat)) : 0;
		const danceHop = isDancing ? beat * 0.032 * scale : 0;
		const danceRockZ = isDancing ? Math.sin(elapsedSec * 6.2) * (0.14 + beat * 0.16) : 0;
		const danceNodX = isDancing ? -0.06 + beat * 0.22 : 0;
		const danceSwivelY = isDancing ? Math.sin(elapsedSec * 3.1) * 0.42 : 0;
		if (isDancing) {
			body.rotation.y += Math.sin(elapsedSec * 6.2) * dt * (1.2 + beat * 2.2);
		}

		// Eye glow pulse during hop, dance, or spotlight beam
		if (hopTimer > 0 || beamActive || beat > 0.35) {
			pupilMat.color.setHex(0xffe066);
		} else {
			pupilMat.color.setHex(0xffa62b);
		}
		if (beamActive) {
			beamMat.opacity = 0.14 + Math.sin(elapsedSec * 4.5) * 0.03;
		}

		group.position.set(x, 0, z);
		body.position.y = radius + hopLift + danceHop * 0.5;
		head.rotation.order = 'YXZ';
		head.rotation.y = headingAngle + headLookOffset + hopSpin + danceSwivelY;
		head.rotation.x = Math.min(0.18, speed * 0.22) + danceNodX;
		head.rotation.z = Math.max(-0.28, Math.min(0.28, -turnDelta * 0.16 + danceRockZ));
		head.position.y = headBaseY + hopLift * 1.15 + danceHop + Math.sin(elapsedSec * 5.2) * 0.004 * scale;
	};

	const dispose = () => {
		for (const g of ownedGeometries) g.dispose();
		for (const m of ownedMaterials) m.dispose();
		for (const t of ownedTextures) t.dispose();
	};

	return { group, body, head, hitTarget, radius, triggerExcitedHop, setSpotlightBeam, update, dispose };
}
