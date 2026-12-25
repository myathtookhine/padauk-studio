import type * as ThreeTypes from 'three';

type THREEModule = typeof ThreeTypes;

export function createPlasterWallTexture(
	THREE: THREEModule,
	stops: Array<[number, string]>,
	repeatX: number,
	anisotropy: number
): ThreeTypes.CanvasTexture {
	const size = 512;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		const grad = ctx.createLinearGradient(0, 0, 0, size);
		for (const [pos, col] of stops) grad.addColorStop(pos, col);
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, size, size);

		// Subtle Venetian plaster mottling
		for (let i = 0; i < 110; i++) {
			const x = (i * 197 + 31) % size;
			const y = (i * 113 + 73) % size;
			const rad = 28 + ((i * 29) % 68);
			const light = i % 2 === 0;
			const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
			g.addColorStop(0, light ? 'rgba(255, 250, 242, 0.022)' : 'rgba(0, 0, 0, 0.032)');
			g.addColorStop(1, 'rgba(0, 0, 0, 0)');
			ctx.fillStyle = g;
			ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
		}

		// Fine matte mineral plaster micro-grain
		const img = ctx.getImageData(0, 0, size, size);
		const data = img.data;
		let seed = 1337;
		for (let i = 0; i < data.length; i += 4) {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			const grain = ((seed >>> 24) / 255 - 0.5) * 8;
			data[i] = Math.max(0, Math.min(255, data[i] + grain));
			data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + grain));
			data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + grain));
		}
		ctx.putImageData(img, 0, 0);

		// Subtle vertical architectural plaster panel seams
		for (const sx of [0, size / 2]) {
			ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
			ctx.fillRect(sx, 0, 2, size);
			ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
			ctx.fillRect(sx + 2, 0, 1, size);
		}
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.ClampToEdgeWrapping;
	tex.repeat.set(repeatX, 1);
	tex.anisotropy = anisotropy;
	tex.needsUpdate = true;
	return tex;
}

export function createPolishedConcreteFloorTexture(
	THREE: THREEModule,
	innerRadiusRatio: number,
	outerSlotAngles: number[],
	innerSlotAngles: number[],
	outerRadius: number,
	innerRadius: number,
	anisotropy: number
): ThreeTypes.CanvasTexture {
	const size = 1024;
	const half = size / 2;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		const grad = ctx.createRadialGradient(half, half, half * innerRadiusRatio, half, half, half);
		grad.addColorStop(0, '#111113');
		grad.addColorStop(0.18, '#1a1a1d');
		grad.addColorStop(0.55, '#202023');
		grad.addColorStop(0.86, '#19191c');
		grad.addColorStop(1, '#101012');
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, size, size);

		for (let i = 0; i < 220; i++) {
			const a = (i * 2.39996) % (Math.PI * 2);
			const rr = innerRadiusRatio + (((i * 73) % 100) / 100) * (1 - innerRadiusRatio);
			const x = half + Math.cos(a) * half * rr;
			const y = half + Math.sin(a) * half * rr;
			const rad = 18 + ((i * 31) % 52);
			const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
			g.addColorStop(0, i % 2 === 0 ? 'rgba(255, 252, 246, 0.024)' : 'rgba(0, 0, 0, 0.04)');
			g.addColorStop(1, 'rgba(0, 0, 0, 0)');
			ctx.fillStyle = g;
			ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
		}

		const img = ctx.getImageData(0, 0, size, size);
		const data = img.data;
		let seed = 4242;
		for (let i = 0; i < data.length; i += 4) {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			const g = ((seed >>> 24) / 255 - 0.5) * 7;
			data[i] = Math.max(0, Math.min(255, data[i] + g));
			data[i + 1] = Math.max(0, Math.min(255, data[i + 1] + g));
			data[i + 2] = Math.max(0, Math.min(255, data[i + 2] + g));
		}
		ctx.putImageData(img, 0, 0);

		ctx.strokeStyle = 'rgba(0, 0, 0, 0.28)';
		ctx.lineWidth = 1.5;
		const joints = 24;
		for (let j = 0; j < joints; j++) {
			const ang = (j / joints) * Math.PI * 2;
			ctx.beginPath();
			ctx.moveTo(
				half + Math.cos(ang) * half * innerRadiusRatio,
				half + Math.sin(ang) * half * innerRadiusRatio
			);
			ctx.lineTo(half + Math.cos(ang) * half, half + Math.sin(ang) * half);
			ctx.stroke();
		}
		ctx.strokeStyle = 'rgba(255, 255, 255, 0.025)';
		ctx.lineWidth = 1;
		ctx.beginPath();
		ctx.arc(half, half, half * ((1 + innerRadiusRatio) / 2), 0, Math.PI * 2);
		ctx.stroke();

		const paintLightPool = (angle: number, worldR: number, rx: number, ry: number, alpha: number) => {
			const ratio = worldR / outerRadius;
			const cx = half + Math.cos(angle) * half * ratio;
			const cy = half + Math.sin(angle) * half * ratio;
			ctx.save();
			ctx.translate(cx, cy);
			ctx.rotate(angle);
			ctx.scale(rx / ry, 1);
			const pool = ctx.createRadialGradient(0, 0, 2, 0, 0, ry);
			pool.addColorStop(0, `rgba(255, 241, 214, ${alpha})`);
			pool.addColorStop(0.45, `rgba(255, 232, 194, ${alpha * 0.42})`);
			pool.addColorStop(1, 'rgba(255, 224, 180, 0)');
			ctx.fillStyle = pool;
			ctx.beginPath();
			ctx.arc(0, 0, ry, 0, Math.PI * 2);
			ctx.fill();
			ctx.restore();
		};

		for (const a of outerSlotAngles) {
			paintLightPool(a, outerRadius - 0.95, 26, 46, 0.14);
		}
		for (const a of innerSlotAngles) {
			paintLightPool(a, innerRadius + 0.95, 24, 42, 0.12);
		}
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = anisotropy;
	tex.needsUpdate = true;
	return tex;
}

export function createWoodBenchTexture(
	THREE: THREEModule,
	anisotropy: number
): ThreeTypes.CanvasTexture {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 128;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		ctx.fillStyle = '#29221c';
		ctx.fillRect(0, 0, 256, 128);
		for (let y = 0; y < 128; y += 2) {
			const shade = Math.sin(y * 0.24) * 6 + Math.cos(y * 0.67) * 3;
			const r = Math.round(42 + shade);
			const g = Math.round(35 + shade * 0.85);
			const b = Math.round(29 + shade * 0.7);
			ctx.fillStyle = `rgb(${r}, ${g}, ${b})`;
			ctx.fillRect(0, y, 256, 2);
		}
		const sheen = ctx.createLinearGradient(0, 0, 256, 0);
		sheen.addColorStop(0, 'rgba(255, 244, 224, 0)');
		sheen.addColorStop(0.5, 'rgba(255, 244, 224, 0.06)');
		sheen.addColorStop(1, 'rgba(255, 244, 224, 0)');
		ctx.fillStyle = sheen;
		ctx.fillRect(0, 0, 256, 128);
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.anisotropy = anisotropy;
	tex.needsUpdate = true;
	return tex;
}

export function createSpotlightTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 512;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		ctx.save();
		ctx.translate(128, 168);
		ctx.scale(0.95, 1.45);
		const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, 132);
		grad.addColorStop(0, 'rgba(255, 244, 224, 0.24)');
		grad.addColorStop(0.32, 'rgba(255, 234, 200, 0.13)');
		grad.addColorStop(0.65, 'rgba(255, 222, 174, 0.045)');
		grad.addColorStop(1, 'rgba(255, 218, 168, 0)');
		ctx.fillStyle = grad;
		ctx.fillRect(-132, -168, 264, 512);
		ctx.restore();

		ctx.globalCompositeOperation = 'destination-in';
		const mask = ctx.createLinearGradient(0, 0, 0, 512);
		mask.addColorStop(0, 'rgba(255,255,255,0)');
		mask.addColorStop(0.14, 'rgba(255,255,255,0.85)');
		mask.addColorStop(0.36, 'rgba(255,255,255,1)');
		mask.addColorStop(0.76, 'rgba(255,255,255,0.28)');
		mask.addColorStop(0.96, 'rgba(255,255,255,0)');
		mask.addColorStop(1, 'rgba(255,255,255,0)');
		ctx.fillStyle = mask;
		ctx.fillRect(0, 0, 256, 512);
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.needsUpdate = true;
	return tex;
}

/** Subtle mineral plaster bump map so track spotlights rake naturally across curved walls. */
export function createPlasterBumpTexture(
	THREE: THREEModule,
	repeatX: number,
	anisotropy: number
): ThreeTypes.CanvasTexture {
	const size = 256;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		ctx.fillStyle = '#808080';
		ctx.fillRect(0, 0, size, size);
		const img = ctx.getImageData(0, 0, size, size);
		const data = img.data;
		let seed = 9187;
		for (let i = 0; i < data.length; i += 4) {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			const v = 128 + Math.round(((seed >>> 24) / 255 - 0.5) * 34);
			data[i] = v;
			data[i + 1] = v;
			data[i + 2] = v;
			data[i + 3] = 255;
		}
		ctx.putImageData(img, 0, 0);
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(repeatX, 2);
	tex.anisotropy = anisotropy;
	tex.needsUpdate = true;
	return tex;
}

/**
 * Fine woven artist-canvas bump texture so overhead museum spotlights catch
 * subtle linen weave grain across every painting naturally.
 */
export function createCanvasWeaveBumpTexture(
	THREE: THREEModule,
	anisotropy: number
): ThreeTypes.CanvasTexture {
	const size = 256;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		ctx.fillStyle = '#808080';
		ctx.fillRect(0, 0, size, size);

		// Fine warp & weft linen threads
		for (let y = 0; y < size; y += 2) {
			ctx.fillStyle = y % 4 === 0 ? 'rgba(255, 255, 255, 0.14)' : 'rgba(0, 0, 0, 0.12)';
			ctx.fillRect(0, y, size, 1);
		}
		for (let x = 0; x < size; x += 2) {
			ctx.fillStyle = x % 4 === 0 ? 'rgba(255, 255, 255, 0.12)' : 'rgba(0, 0, 0, 0.11)';
			ctx.fillRect(x, 0, 1, size);
		}

		// Organic painterly micro-texture variation
		const img = ctx.getImageData(0, 0, size, size);
		const data = img.data;
		let seed = 2027;
		for (let i = 0; i < data.length; i += 4) {
			seed = (seed * 1664525 + 1013904223) >>> 0;
			const n = ((seed >>> 24) / 255 - 0.5) * 18;
			const v = Math.max(0, Math.min(255, Math.round(data[i] + n)));
			data[i] = v;
			data[i + 1] = v;
			data[i + 2] = v;
		}
		ctx.putImageData(img, 0, 0);
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(3.5, 3.5);
	tex.anisotropy = anisotropy;
	tex.needsUpdate = true;
	return tex;
}

/**
 * Subtle satin-varnish roughness map (0.68..0.88) so paintings pick up a gentle,
 * realistic painterly sheen under the overhead track spotlights as the camera moves.
 */
export function createPaintingRoughnessTexture(
	THREE: THREEModule,
	anisotropy: number
): ThreeTypes.CanvasTexture {
	const size = 256;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		ctx.fillStyle = 'rgb(202, 202, 202)'; // ~0.79 base roughness
		ctx.fillRect(0, 0, size, size);

		// Soft organic brushstroke varnish variation
		for (let i = 0; i < 90; i++) {
			const x = (i * 83 + 17) % size;
			const y = (i * 127 + 41) % size;
			const rx = 18 + (i % 34);
			const ry = 8 + (i % 16);
			const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
			g.addColorStop(0, i % 2 === 0 ? 'rgba(170, 170, 170, 0.28)' : 'rgba(228, 228, 228, 0.25)');
			g.addColorStop(1, 'rgba(202, 202, 202, 0)');
			ctx.save();
			ctx.translate(x, y);
			ctx.rotate((i % 7) * 0.45);
			ctx.scale(1, ry / rx);
			ctx.fillStyle = g;
			ctx.beginPath();
			ctx.arc(0, 0, rx, 0, Math.PI * 2);
			ctx.fill();
			ctx.restore();
		}
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(2, 2);
	tex.anisotropy = anisotropy;
	tex.needsUpdate = true;
	return tex;
}

/**
 * Natural recessed-frame ambient occlusion & top-lit falloff overlay texture (aoMap).
 * Grounds every painting inside its matte-black museum frame with soft lip shadow
 * and gentle overhead directional light falloff.
 */
export function createPaintingAoOverlayTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const size = 256;
	const canvas = document.createElement('canvas');
	canvas.width = size;
	canvas.height = size;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		// Base full illumination with subtle overhead directional falloff toward bottom
		const baseGrad = ctx.createLinearGradient(0, 0, 0, size);
		baseGrad.addColorStop(0, '#f0f0f0');
		baseGrad.addColorStop(0.22, '#ffffff');
		baseGrad.addColorStop(0.75, '#f2f2f2');
		baseGrad.addColorStop(1, '#dfdfdf');
		ctx.fillStyle = baseGrad;
		ctx.fillRect(0, 0, size, size);

		// Subtle top overhang shadow from the museum frame lip under overhead track light
		const topLip = ctx.createLinearGradient(0, 0, 0, 26);
		topLip.addColorStop(0, 'rgba(0, 0, 0, 0.34)');
		topLip.addColorStop(0.45, 'rgba(0, 0, 0, 0.11)');
		topLip.addColorStop(1, 'rgba(0, 0, 0, 0)');
		ctx.fillStyle = topLip;
		ctx.fillRect(0, 0, size, 26);

		// Gentle inner-edge shadow along left, right, and bottom frame recesses
		const leftLip = ctx.createLinearGradient(0, 0, 18, 0);
		leftLip.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
		leftLip.addColorStop(1, 'rgba(0, 0, 0, 0)');
		ctx.fillStyle = leftLip;
		ctx.fillRect(0, 0, 18, size);

		const rightLip = ctx.createLinearGradient(size, 0, size - 18, 0);
		rightLip.addColorStop(0, 'rgba(0, 0, 0, 0.22)');
		rightLip.addColorStop(1, 'rgba(0, 0, 0, 0)');
		ctx.fillStyle = rightLip;
		ctx.fillRect(size - 18, 0, 18, size);

		const bottomLip = ctx.createLinearGradient(0, size, 0, size - 18);
		bottomLip.addColorStop(0, 'rgba(0, 0, 0, 0.20)');
		bottomLip.addColorStop(1, 'rgba(0, 0, 0, 0)');
		ctx.fillStyle = bottomLip;
		ctx.fillRect(0, size - 18, size, 18);
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.needsUpdate = true;
	return tex;
}

export function createShadowTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const canvas = document.createElement('canvas');
	canvas.width = 256;
	canvas.height = 256;
	const ctx = canvas.getContext('2d');
	if (ctx) {
		const grad = ctx.createRadialGradient(128, 128, 36, 128, 128, 128);
		grad.addColorStop(0, 'rgba(0, 0, 0, 0.68)');
		grad.addColorStop(0.52, 'rgba(0, 0, 0, 0.34)');
		grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
		ctx.fillStyle = grad;
		ctx.fillRect(0, 0, 256, 256);
	}
	const tex = new THREE.CanvasTexture(canvas);
	tex.needsUpdate = true;
	return tex;
}
