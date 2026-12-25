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
		grad.addColorStop(0, 'rgba(255, 245, 226, 0.42)');
		grad.addColorStop(0.28, 'rgba(255, 236, 204, 0.24)');
		grad.addColorStop(0.62, 'rgba(255, 224, 178, 0.08)');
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
