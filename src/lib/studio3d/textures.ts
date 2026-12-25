import type * as ThreeTypes from 'three';

type THREEModule = typeof ThreeTypes;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d')!;
	return [canvas, ctx];
}

/** Warm wide-plank teak/oak floorboards with organic wavy wood grain, knots, and plank bevels. */
export function createWoodFloorTexture(THREE: THREEModule, maxAniso: number): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(1024, 1024);

	ctx.fillStyle = '#755032';
	ctx.fillRect(0, 0, 1024, 1024);

	const planks = 8;
	const plankH = 1024 / planks;

	for (let p = 0; p < planks; p++) {
		const y = p * plankH;
		// Plank-to-plank warm teak/oak tone variation
		const toneShift = ((p * 41) % 25) - 12;
		const r = Math.min(255, Math.max(0, 126 + toneShift));
		const g = Math.min(255, Math.max(0, 86 + Math.round(toneShift * 0.72)));
		const b = Math.min(255, Math.max(0, 54 + Math.round(toneShift * 0.52)));

		// Subtle lengthwise wood sheen gradient
		const plankGrad = ctx.createLinearGradient(0, y, 1024, y + plankH);
		plankGrad.addColorStop(0, `rgb(${r},${g},${b})`);
		plankGrad.addColorStop(0.5, `rgb(${Math.min(255, r + 8)},${Math.min(255, g + 6)},${Math.min(255, b + 4)})`);
		plankGrad.addColorStop(1, `rgb(${Math.max(0, r - 6)},${Math.max(0, g - 5)},${Math.max(0, b - 3)})`);
		ctx.fillStyle = plankGrad;
		ctx.fillRect(0, y, 1024, plankH - 3);

		// Organic wavy wood grain fibers
		for (let i = 0; i < 64; i++) {
			const baseY = y + ((i * 19 + p * 13) % (plankH - 8)) + 4;
			const amp = 1.2 + (i % 4) * 0.65;
			const freq = 0.008 + (i % 5) * 0.0025;
			const phase = p * 1.7 + i * 0.6;
			ctx.beginPath();
			for (let x = 0; x <= 1024; x += 32) {
				const wy = baseY + Math.sin(x * freq + phase) * amp;
				if (x === 0) ctx.moveTo(x, wy);
				else ctx.lineTo(x, wy);
			}
			ctx.strokeStyle =
				i % 3 === 0 ? 'rgba(42, 23, 10, 0.16)' : i % 3 === 1 ? 'rgba(218, 174, 122, 0.09)' : 'rgba(68, 38, 18, 0.1)';
			ctx.lineWidth = 0.8 + (i % 3) * 0.55;
			ctx.stroke();
		}

		// Occasional subtle natural wood knot
		if (p % 2 === 0) {
			const kx = ((p * 271 + 190) % 760) + 120;
			const ky = y + plankH * (0.32 + (p % 3) * 0.18);
			const knotGrad = ctx.createRadialGradient(kx, ky, 1, kx, ky, 14);
			knotGrad.addColorStop(0, 'rgba(34, 18, 8, 0.42)');
			knotGrad.addColorStop(0.55, 'rgba(64, 36, 16, 0.18)');
			knotGrad.addColorStop(1, 'rgba(64, 36, 16, 0)');
			ctx.fillStyle = knotGrad;
			ctx.beginPath();
			ctx.ellipse(kx, ky, 16, 7, 0.08, 0, Math.PI * 2);
			ctx.fill();
		}

		// Plank butt-joint seam with subtle bevel highlight
		const jointX = ((p * 313 + 180) % 860) + 80;
		ctx.fillStyle = 'rgba(28, 15, 7, 0.58)';
		ctx.fillRect(jointX, y, 2.5, plankH);
		ctx.fillStyle = 'rgba(225, 188, 142, 0.1)';
		ctx.fillRect(jointX + 3, y, 1.5, plankH - 3);

		// Horizontal chamfered bevel between planks
		ctx.fillStyle = 'rgba(24, 13, 6, 0.65)';
		ctx.fillRect(0, y + plankH - 3, 1024, 3);
		ctx.fillStyle = 'rgba(230, 192, 148, 0.1)';
		ctx.fillRect(0, y, 1024, 1.5);
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(4, 3.2);
	tex.anisotropy = maxAniso;
	return tex;
}

/** Matching grayscale bump map for wide-plank wood floor seams and grain relief. */
export function createWoodFloorBumpTexture(THREE: THREEModule, maxAniso: number): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);
	ctx.fillStyle = '#b0b0b0';
	ctx.fillRect(0, 0, 512, 512);

	const planks = 8;
	const plankH = 512 / planks;
	for (let p = 0; p < planks; p++) {
		const y = p * plankH;
		// Fine longitudinal grain relief
		for (let i = 0; i < 36; i++) {
			const gy = y + ((i * 17 + p * 11) % (plankH - 4)) + 2;
			ctx.fillStyle = i % 2 === 0 ? 'rgba(60,60,60,0.22)' : 'rgba(235,235,235,0.16)';
			ctx.fillRect(0, gy, 512, 1 + (i % 2));
		}
		// Butt joint groove
		const jointX = Math.round((((p * 313 + 180) % 860) + 80) * 0.5);
		ctx.fillStyle = '#181818';
		ctx.fillRect(jointX, y, 2, plankH);
		// Plank seam groove
		ctx.fillStyle = '#141414';
		ctx.fillRect(0, y + plankH - 2, 512, 2);
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(4, 3.2);
	tex.anisotropy = maxAniso;
	return tex;
}

/** Warm sunlit apartment Venetian lime-plaster wall texture with layered trowel strokes. */
export function createPlasterWallTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);

	ctx.fillStyle = '#eae1d3';
	ctx.fillRect(0, 0, 512, 512);

	// Layered limewash trowel clouds
	for (let i = 0; i < 180; i++) {
		const x = (i * 97) % 512;
		const y = (i * 151) % 512;
		const rx = 32 + (i % 56);
		const ry = 18 + (i % 34);
		ctx.save();
		ctx.translate(x, y);
		ctx.rotate(((i % 7) - 3) * 0.14);
		ctx.scale(1, ry / rx);
		const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
		const warm =
			i % 3 === 0
				? 'rgba(206, 190, 166, 0.16)'
				: i % 3 === 1
					? 'rgba(255, 250, 242, 0.16)'
					: 'rgba(188, 172, 150, 0.1)';
		grad.addColorStop(0, warm);
		grad.addColorStop(1, 'rgba(234, 225, 211, 0)');
		ctx.fillStyle = grad;
		ctx.beginPath();
		ctx.arc(0, 0, rx, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}

	// Fine mineral plaster speckle
	for (let i = 0; i < 2800; i++) {
		const x = (i * 73 + (i % 13) * 19) % 512;
		const y = (i * 139 + (i % 17) * 11) % 512;
		ctx.fillStyle = i % 3 === 0 ? 'rgba(108, 92, 74, 0.065)' : 'rgba(255, 252, 246, 0.065)';
		ctx.fillRect(x, y, 2, 1 + (i % 2));
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(3, 1.5);
	return tex;
}

/** Matching subtle mineral/trowel bump map for lime-plaster walls & ceiling. */
export function createPlasterBumpTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);
	ctx.fillStyle = '#808080';
	ctx.fillRect(0, 0, 512, 512);

	for (let i = 0; i < 140; i++) {
		const x = (i * 89) % 512;
		const y = (i * 137) % 512;
		const rad = 22 + (i % 40);
		const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
		g.addColorStop(0, i % 2 === 0 ? 'rgba(220,220,220,0.18)' : 'rgba(40,40,40,0.18)');
		g.addColorStop(1, 'rgba(128,128,128,0)');
		ctx.fillStyle = g;
		ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
	}
	for (let i = 0; i < 3200; i++) {
		const x = (i * 67 + (i % 11) * 23) % 512;
		const y = (i * 131 + (i % 19) * 7) % 512;
		ctx.fillStyle = i % 2 === 0 ? 'rgba(240,240,240,0.16)' : 'rgba(30,30,30,0.16)';
		ctx.fillRect(x, y, 2, 2);
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(3, 1.5);
	return tex;
}

/** Rich walnut/teak wood grain texture for studio furniture (easel, chairs, shelves, door trim). */
export function createFurnitureWoodTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);
	ctx.fillStyle = '#b9936a';
	ctx.fillRect(0, 0, 512, 512);

	for (let i = 0; i < 95; i++) {
		const y = (i * 11) % 512;
		ctx.beginPath();
		for (let x = 0; x <= 512; x += 24) {
			const wy = y + Math.sin(x * 0.018 + i * 0.7) * 2.2;
			if (x === 0) ctx.moveTo(x, wy);
			else ctx.lineTo(x, wy);
		}
		ctx.strokeStyle = i % 2 === 0 ? 'rgba(62, 36, 16, 0.22)' : 'rgba(245, 214, 175, 0.14)';
		ctx.lineWidth = 1 + (i % 3) * 0.7;
		ctx.stroke();
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(1.5, 1.5);
	return tex;
}

/** Tactile woven linen / bouclé fabric bump texture for sofa, cushions, pillows, and curtains. */
export function createFabricWeaveTexture(THREE: THREEModule, repeat = 8): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 256);
	ctx.fillStyle = '#808080';
	ctx.fillRect(0, 0, 256, 256);

	for (let y = 0; y < 256; y += 4) {
		for (let x = 0; x < 256; x += 4) {
			const alt = ((x + y) / 4) % 2 === 0;
			ctx.fillStyle = alt ? '#a8a8a8' : '#5e5e5e';
			ctx.fillRect(x, y, 3, 2);
			ctx.fillStyle = alt ? '#666666' : '#9c9c9c';
			ctx.fillRect(x + 1, y + 2, 2, 2);
		}
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(repeat, repeat);
	return tex;
}

/** Warm paint-speckled studio worktable wood texture. */
export function createStudioTableTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);

	ctx.fillStyle = '#9a714a';
	ctx.fillRect(0, 0, 512, 512);

	for (let i = 0; i < 90; i++) {
		const y = (i * 23) % 512;
		ctx.fillStyle = i % 2 === 0 ? 'rgba(65, 40, 20, 0.12)' : 'rgba(225, 190, 145, 0.1)';
		ctx.fillRect(0, y, 512, 2 + (i % 3));
	}

	// Lived-in acrylic/oil paint smudges & flecks on tabletop
	const splatters: Array<[number, number, number, string]> = [
		[110, 140, 16, 'rgba(245, 178, 18, 0.55)'],
		[132, 152, 7, 'rgba(245, 178, 18, 0.42)'],
		[220, 260, 22, 'rgba(242, 238, 226, 0.5)'],
		[265, 240, 11, 'rgba(54, 102, 178, 0.48)'],
		[340, 180, 15, 'rgba(198, 66, 48, 0.45)'],
		[360, 205, 8, 'rgba(245, 178, 18, 0.5)'],
		[185, 355, 14, 'rgba(62, 128, 92, 0.42)'],
		[390, 340, 19, 'rgba(240, 234, 220, 0.42)']
	];
	for (const [x, y, r, color] of splatters) {
		ctx.beginPath();
		ctx.ellipse(x, y, r, r * 0.72, (x % 6) * 0.4, 0, Math.PI * 2);
		ctx.fillStyle = color;
		ctx.fill();
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** Stretched unpainted linen canvas weave texture. */
export function createBlankCanvasTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);

	ctx.fillStyle = '#f2ece1';
	ctx.fillRect(0, 0, 512, 512);

	// Woven linen crosshatch
	ctx.fillStyle = 'rgba(176, 162, 140, 0.14)';
	for (let x = 0; x < 512; x += 4) {
		ctx.fillRect(x, 0, 1, 512);
	}
	ctx.fillStyle = 'rgba(160, 145, 124, 0.12)';
	for (let y = 0; y < 512; y += 4) {
		ctx.fillRect(0, y, 512, 1);
	}

	// Subtle gesso brush stroke sheen
	const grad = ctx.createLinearGradient(0, 0, 512, 512);
	grad.addColorStop(0, 'rgba(255, 252, 245, 0.2)');
	grad.addColorStop(1, 'rgba(210, 196, 175, 0.16)');
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 512, 512);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** Warm woven studio floor rug texture. */
export function createWovenRugTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);

	ctx.fillStyle = '#d6c6b0';
	ctx.fillRect(0, 0, 512, 512);

	// Subtle woven bands
	const bands = [
		{ y: 36, h: 16, c: '#a65d3f' },
		{ y: 62, h: 6, c: '#c98a3a' },
		{ y: 444, h: 6, c: '#c98a3a' },
		{ y: 460, h: 16, c: '#a65d3f' }
	];
	for (const b of bands) {
		ctx.fillStyle = b.c;
		ctx.fillRect(16, b.y, 480, b.h);
	}

	// Center warm diamond motif
	ctx.strokeStyle = 'rgba(120, 74, 48, 0.35)';
	ctx.lineWidth = 4;
	for (let i = 0; i < 3; i++) {
		const cx = 136 + i * 120;
		const cy = 256;
		ctx.beginPath();
		ctx.moveTo(cx, cy - 42);
		ctx.lineTo(cx + 42, cy);
		ctx.lineTo(cx, cy + 42);
		ctx.lineTo(cx - 42, cy);
		ctx.closePath();
		ctx.stroke();
	}

	// Fabric weave grain
	for (let y = 0; y < 512; y += 3) {
		ctx.fillStyle = y % 6 === 0 ? 'rgba(80, 56, 36, 0.08)' : 'rgba(255, 248, 236, 0.08)';
		ctx.fillRect(0, y, 512, 1);
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** Soft radial contact & cast shadow texture for grounding furniture and leaning canvases. */
export function createContactShadowTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 256);
	const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
	grad.addColorStop(0, 'rgba(12, 8, 5, 0.72)');
	grad.addColorStop(0.5, 'rgba(14, 9, 6, 0.36)');
	grad.addColorStop(0.82, 'rgba(16, 10, 6, 0.1)');
	grad.addColorStop(1, 'rgba(16, 10, 6, 0)');
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 256, 256);

	const tex = new THREE.CanvasTexture(canvas);
	return tex;
}

/** Soft billowing highland fog / valley mist ribbon texture. */
export function createMistTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 256);
	ctx.clearRect(0, 0, 512, 256);

	const puffs: Array<[number, number, number, number, number]> = [
		[110, 145, 120, 62, 0.34],
		[225, 128, 155, 78, 0.4],
		[350, 148, 135, 66, 0.35],
		[430, 162, 95, 50, 0.24],
		[70, 165, 85, 44, 0.22]
	];
	for (const [x, y, rx, ry, a] of puffs) {
		ctx.save();
		ctx.translate(x, y);
		ctx.scale(1, ry / rx);
		const g = ctx.createRadialGradient(0, 0, rx * 0.08, 0, 0, rx);
		g.addColorStop(0, `rgba(248, 240, 228, ${a})`);
		g.addColorStop(0.55, `rgba(235, 228, 218, ${a * 0.45})`);
		g.addColorStop(1, 'rgba(235, 228, 218, 0)');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(0, 0, rx, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/**
 * High-resolution 2048×1024 seamless 360° Kalaw Shan Highland winter panorama:
 * - Soft overcast winter morning sky with layered stratus clouds & pale diffused sun
 * - 5 fractal-noise (multi-octave harmonic) mountain ranges with directional sunlit/shadowed
 *   ridges, alpine snow-dusted distant peaks, pine-bristled crestlines, and valley mist banks
 */
export function createKalawMountainsTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const W = 2048;
	const H = 1024;
	const [canvas, ctx] = makeCanvas(W, H);

	// 1. Overcast Kalaw winter morning sky
	const sky = ctx.createLinearGradient(0, 0, 0, H);
	sky.addColorStop(0, '#7c92a4');
	sky.addColorStop(0.24, '#9eb1bf');
	sky.addColorStop(0.46, '#c4cfd6');
	sky.addColorStop(0.62, '#d5dcde');
	sky.addColorStop(1, '#c8d0cf');
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, W, H);

	// Soft layered winter cloud banks across upper sky
	for (let c = 0; c < 48; c++) {
		const cx = ((c * 197) % W);
		const cy = 65 + (c % 7) * 44;
		const rx = 120 + (c % 5) * 65;
		const ry = 22 + (c % 4) * 14;
		ctx.save();
		ctx.translate(cx, cy);
		ctx.scale(1, ry / rx);
		const g = ctx.createRadialGradient(0, 0, rx * 0.1, 0, 0, rx);
		g.addColorStop(0, c % 2 === 0 ? 'rgba(244, 247, 249, 0.24)' : 'rgba(136, 154, 168, 0.16)');
		g.addColorStop(1, 'rgba(200, 212, 220, 0)');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(0, 0, rx, 0, Math.PI * 2);
		ctx.fill();
		ctx.restore();
	}

	// Pale diffused morning sun glowing gently behind misty clouds
	const sun = ctx.createRadialGradient(1180, 290, 16, 1180, 290, 380);
	sun.addColorStop(0, 'rgba(255, 248, 232, 0.72)');
	sun.addColorStop(0.35, 'rgba(238, 234, 222, 0.3)');
	sun.addColorStop(1, 'rgba(210, 220, 224, 0)');
	ctx.fillStyle = sun;
	ctx.fillRect(0, 0, W, H);

	// Seamless periodic multi-octave mountain height function (wraps cleanly at x=0 and x=W)
	const sampleRidge = (x: number, baseY: number, amp: number, seed: number) => {
		const t = (x / W) * Math.PI * 2;
		const h =
			Math.sin(t * 2 + seed) * 0.42 +
			Math.sin(t * 5 + seed * 1.7) * 0.26 +
			Math.sin(t * 11 + seed * 2.9) * 0.15 +
			Math.sin(t * 23 + seed * 4.3) * 0.08 +
			Math.sin(t * 47 + seed * 6.1) * 0.045 +
			Math.sin(t * 91 + seed * 8.7) * 0.02;
		// Sharpen peaks slightly with ridge-noise shaping
		const ridged = 1 - Math.abs(h);
		return baseY - amp * (h * 0.65 + (ridged - 0.65) * 0.55);
	};

	const drawRealisticRange = (opts: {
		baseY: number;
		amp: number;
		seed: number;
		topRgb: [number, number, number];
		botRgb: [number, number, number];
		sunTint: string;
		shadowTint: string;
		mistAlpha: number;
		pineCrest?: boolean;
		snowDust?: boolean;
	}) => {
		const step = 4;
		const ys = new Float32Array(W / step + 1);
		let minY = H;
		for (let i = 0; i < ys.length; i++) {
			const y = sampleRidge(i * step, opts.baseY, opts.amp, opts.seed);
			ys[i] = y;
			if (y < minY) minY = y;
		}

		// Base mountain silhouette fill with atmospheric vertical haze gradient
		const grad = ctx.createLinearGradient(0, minY, 0, H);
		grad.addColorStop(0, `rgb(${opts.topRgb[0]}, ${opts.topRgb[1]}, ${opts.topRgb[2]})`);
		grad.addColorStop(0.65, `rgb(${opts.botRgb[0]}, ${opts.botRgb[1]}, ${opts.botRgb[2]})`);
		grad.addColorStop(1, 'rgb(198, 206, 206)');
		ctx.fillStyle = grad;
		ctx.beginPath();
		ctx.moveTo(0, H);
		for (let i = 0; i < ys.length; i++) {
			ctx.lineTo(i * step, ys[i]);
		}
		ctx.lineTo(W, H);
		ctx.closePath();
		ctx.fill();

		// Directional sunlit / shadowed slope facets & vertical ridge gullies
		for (let i = 1; i < ys.length - 1; i += 2) {
			const x = i * step;
			const y = ys[i];
			const slope = ys[i + 1] - ys[i - 1]; // + = right-facing sunlit slope, - = left-facing shadow
			const depth = 65 + ((i * 17) % 120);
			ctx.fillStyle = slope > 0.35 ? opts.sunTint : slope < -0.35 ? opts.shadowTint : 'rgba(0,0,0,0)';
			if (Math.abs(slope) > 0.35) {
				ctx.beginPath();
				ctx.moveTo(x, y);
				ctx.lineTo(x + step * 2, ys[Math.min(ys.length - 1, i + 2)]);
				ctx.lineTo(x + step * 2 + slope * 7, y + depth);
				ctx.lineTo(x + slope * 6, y + depth);
				ctx.closePath();
				ctx.fill();
			}
		}

		// Optional alpine winter snow dusting along highest crests
		if (opts.snowDust) {
			ctx.strokeStyle = 'rgba(244, 248, 252, 0.42)';
			ctx.lineWidth = 3.5;
			ctx.beginPath();
			for (let i = 0; i < ys.length; i++) {
				if (ys[i] < opts.baseY - opts.amp * 0.12) {
					ctx.moveTo(i * step, ys[i] + 1);
					ctx.lineTo(i * step + step, ys[Math.min(ys.length - 1, i + 1)] + 1);
				}
			}
			ctx.stroke();
		}

		// Optional dense bristling pine-tree silhouettes along closer forested ridge crests
		if (opts.pineCrest) {
			ctx.fillStyle = `rgb(${Math.max(0, opts.topRgb[0] - 10)}, ${Math.max(0, opts.topRgb[1] - 8)}, ${Math.max(0, opts.topRgb[2] - 8)})`;
			for (let x = 0; x < W; x += 7) {
				const idx = Math.min(ys.length - 1, Math.round(x / step));
				const y = ys[idx];
				const th = 7 + ((x * 29) % 11);
				const tw = 3 + ((x * 13) % 3);
				ctx.beginPath();
				ctx.moveTo(x, y - th);
				ctx.lineTo(x - tw, y + 3);
				ctx.lineTo(x + tw, y + 3);
				ctx.closePath();
				ctx.fill();
			}
		}

		// Soft valley mist bank tucked along the lower foothills of this range
		if (opts.mistAlpha > 0) {
			const mistY = opts.baseY + opts.amp * 0.38;
			const mistGrad = ctx.createLinearGradient(0, mistY - 55, 0, mistY + 110);
			mistGrad.addColorStop(0, 'rgba(218, 226, 228, 0)');
			mistGrad.addColorStop(0.55, `rgba(218, 226, 228, ${opts.mistAlpha})`);
			mistGrad.addColorStop(1, 'rgba(214, 222, 224, 0)');
			ctx.fillStyle = mistGrad;
			ctx.fillRect(0, mistY - 55, W, 165);
		}
	};

	// Layer 1: Far misty Shan alpine peaks
	drawRealisticRange({
		baseY: 490,
		amp: 135,
		seed: 0.7,
		topRgb: [122, 138, 152],
		botRgb: [188, 198, 206],
		sunTint: 'rgba(226, 232, 236, 0.22)',
		shadowTint: 'rgba(72, 88, 104, 0.2)',
		mistAlpha: 0.42,
		snowDust: true
	});

	// Layer 2: Distant highland ridge
	drawRealisticRange({
		baseY: 555,
		amp: 120,
		seed: 2.4,
		topRgb: [96, 116, 124],
		botRgb: [170, 182, 186],
		sunTint: 'rgba(210, 220, 218, 0.2)',
		shadowTint: 'rgba(48, 66, 74, 0.24)',
		mistAlpha: 0.46
	});

	// Layer 3: Midground Kalaw pine-covered ridge
	drawRealisticRange({
		baseY: 620,
		amp: 105,
		seed: 4.1,
		topRgb: [64, 88, 82],
		botRgb: [142, 156, 154],
		sunTint: 'rgba(176, 194, 178, 0.18)',
		shadowTint: 'rgba(30, 48, 44, 0.28)',
		mistAlpha: 0.5,
		pineCrest: true
	});

	// Layer 4: Near forested valley slope with dense pine silhouettes
	drawRealisticRange({
		baseY: 695,
		amp: 82,
		seed: 5.8,
		topRgb: [44, 68, 56],
		botRgb: [108, 124, 118],
		sunTint: 'rgba(148, 172, 146, 0.16)',
		shadowTint: 'rgba(20, 36, 28, 0.3)',
		mistAlpha: 0.55,
		pineCrest: true
	});

	// Thick Kalaw winter morning valley fog veil over the lower horizon
	const fogVeil = ctx.createLinearGradient(0, 620, 0, H);
	fogVeil.addColorStop(0, 'rgba(214, 222, 222, 0)');
	fogVeil.addColorStop(0.58, 'rgba(212, 220, 220, 0.52)');
	fogVeil.addColorStop(1, 'rgba(196, 206, 204, 0.85)');
	ctx.fillStyle = fogVeil;
	ctx.fillRect(0, 620, W, H - 620);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	return tex;
}

/** Realistic winter Kalaw hillside meadow, mossy pine floor & terraced footpaths texture. */
export function createHillsideTerrainTexture(THREE: THREEModule, maxAniso: number): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(1024, 1024);
	ctx.fillStyle = '#3f5440';
	ctx.fillRect(0, 0, 1024, 1024);

	// Mottled moss, pine needle beds, and cool winter grass patches
	for (let i = 0; i < 420; i++) {
		const x = (i * 137) % 1024;
		const y = (i * 223) % 1024;
		const rad = 26 + (i % 64);
		const g = ctx.createRadialGradient(x, y, 2, x, y, rad);
		const col =
			i % 4 === 0
				? 'rgba(42, 62, 46, 0.34)'
				: i % 4 === 1
					? 'rgba(84, 102, 74, 0.24)'
					: i % 4 === 2
						? 'rgba(104, 88, 66, 0.2)'
						: 'rgba(196, 208, 204, 0.14)';
		g.addColorStop(0, col);
		g.addColorStop(1, 'rgba(63, 84, 64, 0)');
		ctx.fillStyle = g;
		ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
	}

	// Winding pale earthen hillside roads/paths through the valley
	ctx.strokeStyle = 'rgba(138, 124, 104, 0.32)';
	ctx.lineWidth = 14;
	ctx.beginPath();
	ctx.moveTo(0, 420);
	ctx.bezierCurveTo(320, 360, 680, 560, 1024, 480);
	ctx.stroke();

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(3, 2);
	tex.anisotropy = maxAniso;
	return tex;
}

/** Realistic layered pine-needle foliage texture with subtle winter frost tips. */
export function createPineFoliageTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 256);
	ctx.fillStyle = '#25402d';
	ctx.fillRect(0, 0, 256, 256);

	for (let i = 0; i < 950; i++) {
		const x = (i * 47) % 256;
		const y = (i * 83) % 256;
		const len = 8 + (i % 10);
		ctx.strokeStyle =
			i % 5 === 0
				? 'rgba(205, 220, 216, 0.35)' // frost/snow-dusted needle tips
				: i % 2 === 0
					? 'rgba(24, 46, 32, 0.7)'
					: 'rgba(62, 98, 70, 0.55)';
		ctx.lineWidth = 1.6;
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineTo(x + ((i % 5) - 2) * 2.5, y + len);
		ctx.stroke();
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(2, 2);
	return tex;
}

/** Realistic weathered stucco / colonial brick & timber building wall texture. */
export function createBuildingWallTexture(
	THREE: THREEModule,
	baseHex: string,
	accentHex: string
): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 256);
	ctx.fillStyle = baseHex;
	ctx.fillRect(0, 0, 256, 256);

	// Subtle horizontal plaster/masonry courses & weathering
	for (let y = 0; y < 256; y += 16) {
		ctx.fillStyle = y % 32 === 0 ? 'rgba(40, 32, 24, 0.07)' : 'rgba(255, 252, 245, 0.05)';
		ctx.fillRect(0, y, 256, 2);
	}
	for (let i = 0; i < 900; i++) {
		const x = (i * 53) % 256;
		const y = (i * 97) % 256;
		ctx.fillStyle = i % 2 === 0 ? 'rgba(48, 38, 28, 0.06)' : 'rgba(255, 252, 244, 0.06)';
		ctx.fillRect(x, y, 2, 2);
	}
	// Colonial timber corner/floor trim band
	ctx.fillStyle = accentHex;
	ctx.fillRect(0, 242, 256, 14);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	return tex;
}

/** Corrugated highland roof / clay tile shingle texture with light winter frost dusting. */
export function createRoofTileTexture(THREE: THREEModule, baseHex: string): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 256);
	ctx.fillStyle = baseHex;
	ctx.fillRect(0, 0, 256, 256);

	// Corrugated ribs / shingle vertical grooves
	for (let x = 0; x < 256; x += 10) {
		ctx.fillStyle = 'rgba(18, 14, 12, 0.22)';
		ctx.fillRect(x, 0, 3, 256);
		ctx.fillStyle = 'rgba(255, 248, 240, 0.1)';
		ctx.fillRect(x + 3, 0, 2, 256);
	}
	// Horizontal tile overlaps
	for (let y = 0; y < 256; y += 28) {
		ctx.fillStyle = 'rgba(20, 14, 10, 0.24)';
		ctx.fillRect(0, y, 256, 2);
	}
	// Subtle winter frost dusting along upper slopes
	const frost = ctx.createLinearGradient(0, 0, 0, 140);
	frost.addColorStop(0, 'rgba(232, 240, 246, 0.28)');
	frost.addColorStop(1, 'rgba(232, 240, 246, 0)');
	ctx.fillStyle = frost;
	ctx.fillRect(0, 0, 256, 140);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(2, 2);
	return tex;
}

/** Soft translucent rising tea steam wisp texture. */
export function createSteamTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(128, 256);
	ctx.clearRect(0, 0, 128, 256);

	const grad = ctx.createRadialGradient(64, 128, 6, 64, 128, 56);
	grad.addColorStop(0, 'rgba(255, 250, 242, 0.36)');
	grad.addColorStop(0.55, 'rgba(255, 250, 242, 0.14)');
	grad.addColorStop(1, 'rgba(255, 250, 242, 0)');
	ctx.fillStyle = grad;
	ctx.beginPath();
	ctx.ellipse(64, 128, 34, 98, 0.12, 0, Math.PI * 2);
	ctx.fill();

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** Soft glowing winter snowflake sprite texture. */
export function createSnowflakeTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(64, 64);
	ctx.clearRect(0, 0, 64, 64);
	const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
	grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
	grad.addColorStop(0.45, 'rgba(238, 245, 252, 0.55)');
	grad.addColorStop(1, 'rgba(238, 245, 252, 0)');
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 64, 64);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** Procedural cover for "Only The World Ends" (cream cover + colorful geometric abstract square). */
export function createZenBookTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 360);
	ctx.fillStyle = '#e8e2d6';
	ctx.fillRect(0, 0, 256, 360);

	// Title lines top & bottom
	ctx.fillStyle = '#332f2c';
	ctx.fillRect(42, 42, 172, 10);
	ctx.fillStyle = '#6c665f';
	ctx.fillRect(62, 62, 132, 5);

	// Colorful geometric abstract art centerpiece
	ctx.fillStyle = '#dcd5c9';
	ctx.fillRect(36, 94, 184, 172);
	const blocks: Array<[number, number, number, number, string]> = [
		[46, 104, 56, 76, '#395ea8'],
		[104, 104, 52, 44, '#d64531'],
		[158, 104, 52, 82, '#5a3f8c'],
		[104, 150, 52, 48, '#e89b35'],
		[46, 182, 64, 74, '#c73a4a'],
		[112, 200, 98, 56, '#4a73b8'],
		[122, 162, 22, 22, '#f5f0e6']
	];
	for (const [x, y, w, h, c] of blocks) {
		ctx.fillStyle = c;
		ctx.fillRect(x, y, w, h);
	}

	ctx.fillStyle = '#2d2926';
	ctx.fillRect(54, 294, 148, 12);
	ctx.fillStyle = '#6c665f';
	ctx.fillRect(72, 316, 112, 5);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** Procedural cover for ochre-yellow Burmese indie illustrated book. */
export function createYellowComicBookTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 360);
	ctx.fillStyle = '#e0b872';
	ctx.fillRect(0, 0, 256, 360);

	// Top hand-lettered title line
	ctx.fillStyle = '#1f1c26';
	ctx.fillRect(58, 32, 146, 12);

	// Comic panels with black ink frames
	ctx.strokeStyle = '#1f1c26';
	ctx.lineWidth = 4;
	ctx.strokeRect(26, 62, 204, 104);
	// Figure silhouette inside top panel
	ctx.fillStyle = '#23202a';
	ctx.beginPath();
	ctx.arc(118, 98, 16, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillRect(92, 116, 56, 48);

	// Bottom-left panels (dark shadow + window bars)
	ctx.strokeRect(26, 178, 120, 62);
	ctx.fillStyle = '#1c1a22';
	ctx.fillRect(28, 250, 118, 72);
	ctx.fillStyle = '#e0b872';
	ctx.fillRect(56, 266, 26, 46);
	ctx.fillRect(92, 260, 28, 52);

	// Bottom-right vertical branch panel
	ctx.strokeRect(156, 178, 74, 144);
	ctx.fillStyle = '#1f1c26';
	ctx.fillRect(158, 268, 70, 52);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** Procedural cover for Master Art J.101 Drawing & Painting Pad. */
export function createDrawingPadTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 360);
	// Magenta border
	ctx.fillStyle = '#b91c7c';
	ctx.fillRect(0, 0, 256, 360);

	// Left info strip
	ctx.fillStyle = '#e6d8eb';
	ctx.fillRect(6, 6, 52, 348);
	ctx.fillStyle = '#2b2430';
	ctx.fillRect(10, 110, 44, 236);

	// Main white painting panel with vibrant blue/crimson/orange pastel art
	ctx.fillStyle = '#f3eff5';
	ctx.fillRect(64, 12, 180, 336);

	const bg = ctx.createLinearGradient(64, 60, 244, 300);
	bg.addColorStop(0, '#72429c');
	bg.addColorStop(0.5, '#1e82c4');
	bg.addColorStop(1, '#d94862');
	ctx.fillStyle = bg;
	ctx.fillRect(72, 68, 164, 224);

	// Two bright orange/red pastel oranges
	ctx.fillStyle = '#e6332a';
	ctx.beginPath();
	ctx.arc(168, 148, 36, 0, Math.PI * 2);
	ctx.fill();
	ctx.fillStyle = '#f28b2c';
	ctx.beginPath();
	ctx.arc(118, 198, 38, 0, Math.PI * 2);
	ctx.fill();

	// Master Art shield badge top
	ctx.fillStyle = '#c81c74';
	ctx.beginPath();
	ctx.arc(154, 42, 26, 0, Math.PI * 2);
	ctx.fill();

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** Procedural cover for Seikai Spiral Sketchbook. */
export function createSeikaiSketchbookTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 340);
	ctx.fillStyle = '#ebe4e6';
	ctx.fillRect(0, 0, 256, 340);

	// Watercolor street market sketch in upper-middle
	const wash = ctx.createRadialGradient(120, 130, 12, 120, 130, 92);
	wash.addColorStop(0, 'rgba(196, 56, 108, 0.65)');
	wash.addColorStop(0.55, 'rgba(72, 118, 152, 0.45)');
	wash.addColorStop(1, 'rgba(235, 228, 230, 0)');
	ctx.fillStyle = wash;
	ctx.fillRect(24, 48, 198, 150);

	// Inked roofline & market umbrellas
	ctx.fillStyle = '#332436';
	ctx.beginPath();
	ctx.moveTo(34, 110);
	ctx.lineTo(74, 72);
	ctx.lineTo(120, 108);
	ctx.closePath();
	ctx.fill();

	ctx.fillStyle = '#2e7d7b';
	ctx.fillRect(46, 136, 48, 14);
	ctx.fillStyle = '#a8365b';
	ctx.fillRect(102, 140, 44, 12);

	// Bold "SKETCH BOOK" typography
	ctx.fillStyle = '#302b30';
	ctx.font = '600 36px Georgia, serif';
	ctx.fillText('SKETCH', 32, 254);
	ctx.fillText('BOOK', 32, 290);

	ctx.font = '700 14px Georgia, serif';
	ctx.fillText('SEIKAI', 178, 326);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

export type DroidTheme = 'studio' | 'hall';

/**
 * Generative abstract pen-on-paper artwork wrapped seamlessly around the rolling
 * droid's spherical body, inspired by MHK's "S3" painting:
 * - 'studio': warm fine paper ground for the cozy lamp-lit Home Studio
 * - 'hall': dark brushed charcoal-graphite museum ground with luminous S3 ink lines
 *   so the droid harmonizes naturally with the dark curved Gallery Hallway
 */
export function createDroidBodyTexture(
	THREE: THREEModule,
	theme: DroidTheme = 'studio'
): ThreeTypes.CanvasTexture {
	const W = 1024;
	const H = 512;
	const [canvas, ctx] = makeCanvas(W, H);
	const isHall = theme === 'hall';

	// 1. Base ground (dark museum charcoal in Hallway, warm fine paper in Home Studio)
	ctx.fillStyle = isHall ? '#252321' : '#efe9df';
	ctx.fillRect(0, 0, W, H);

	// Subtle surface grain (brushed mineral/graphite in Hallway, paper in Studio)
	for (let i = 0; i < 1400; i++) {
		const gx = Math.random() * W;
		const gy = Math.random() * H;
		ctx.fillStyle = isHall
			? i % 2 === 0
				? 'rgba(255, 245, 228, 0.045)'
				: 'rgba(10, 9, 8, 0.08)'
			: i % 2 === 0
				? 'rgba(95, 82, 66, 0.04)'
				: 'rgba(255, 252, 245, 0.06)';
		ctx.fillRect(gx, gy, 2, 1.5);
	}

	// Soft atmospheric ink smudges like S3's margins
	for (let i = 0; i < 4; i++) {
		const sx = Math.random() * W;
		const sy = 90 + Math.random() * (H - 180);
		const sr = 18 + Math.random() * 26;
		const g = ctx.createRadialGradient(sx, sy, 2, sx, sy, sr);
		g.addColorStop(0, isHall ? 'rgba(250, 179, 4, 0.14)' : 'rgba(218, 86, 128, 0.16)');
		g.addColorStop(1, isHall ? 'rgba(250, 179, 4, 0)' : 'rgba(218, 86, 128, 0)');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(sx, sy, sr, 0, Math.PI * 2);
		ctx.fill();
	}

	// Periodic helper so curves wrap cleanly across x = 0 and x = W with zero seam
	const periodicY = (
		x: number,
		baseY: number,
		a1: number,
		f1: number,
		p1: number,
		a2: number,
		f2: number,
		p2: number
	) => {
		const t = (x / W) * Math.PI * 2;
		return baseY + Math.sin(t * f1 + p1) * a1 + Math.sin(t * f2 + p2) * a2;
	};

	// 2. Delicate pale gold / olive background whisper lines
	for (let i = 0; i < 6; i++) {
		const baseY = 80 + i * 62 + (Math.random() - 0.5) * 24;
		const a1 = 10 + Math.random() * 18;
		const a2 = 5 + Math.random() * 12;
		const f1 = 1 + Math.floor(Math.random() * 3);
		const f2 = 2 + Math.floor(Math.random() * 4);
		const p1 = Math.random() * Math.PI * 2;
		const p2 = Math.random() * Math.PI * 2;
		ctx.beginPath();
		for (let x = 0; x <= W; x += 8) {
			const y = periodicY(x, baseY, a1, f1, p1, a2, f2, p2);
			if (x === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		ctx.strokeStyle = isHall
			? i % 2 === 0
				? 'rgba(250, 179, 4, 0.28)'
				: 'rgba(212, 202, 184, 0.2)'
			: i % 2 === 0
				? 'rgba(186, 174, 96, 0.42)'
				: 'rgba(132, 162, 108, 0.36)';
		ctx.lineWidth = 1.25;
		ctx.stroke();
	}

	// 3. Flowing cerulean / cyan-blue hand-drawn looping ribbons
	for (let i = 0; i < 4; i++) {
		const baseY = 105 + i * 74 + (Math.random() - 0.5) * 28;
		const a1 = 14 + Math.random() * 24;
		const a2 = 8 + Math.random() * 16;
		const f1 = 1 + Math.floor(Math.random() * 3);
		const f2 = 3 + Math.floor(Math.random() * 4);
		const p1 = Math.random() * Math.PI * 2;
		const p2 = Math.random() * Math.PI * 2;
		ctx.beginPath();
		for (let x = 0; x <= W; x += 6) {
			const y = periodicY(x, baseY, a1, f1, p1, a2, f2, p2);
			if (x === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		ctx.strokeStyle = isHall
			? i % 2 === 0
				? '#29a8d8'
				: '#4bc2e8'
			: i % 2 === 0
				? '#0c7fb2'
				: '#1896c8';
		ctx.lineWidth = 2.1 + (i % 2) * 0.6;
		ctx.lineCap = 'round';
		ctx.stroke();
	}

	// 4. Angular vermilion / terracotta-red zigzag waveforms + scattered ink dots
	for (let i = 0; i < 3; i++) {
		let zx = 40 + Math.random() * 240;
		let zy = 165 + i * 82 + (Math.random() - 0.5) * 30;
		ctx.beginPath();
		ctx.moveTo(zx, zy);
		const segs = 7 + Math.floor(Math.random() * 5);
		for (let s = 0; s < segs; s++) {
			const dir = s % 2 === 0 ? 1 : -1;
			zx = (zx + dir * (65 + Math.random() * 115) + W) % W;
			zy += (Math.random() - 0.42) * 32;
			zy = Math.max(85, Math.min(H - 85, zy));
			ctx.lineTo(zx, zy);
			if (Math.random() > 0.45) {
				ctx.fillStyle = isHall ? '#e0523c' : '#c8422b';
				for (let d = 0; d < 3; d++) {
					ctx.fillRect(zx + (Math.random() - 0.5) * 18, zy + (Math.random() - 0.5) * 8, 2.2, 2.2);
				}
			}
		}
		ctx.strokeStyle = isHall ? '#e0523c' : '#cc442c';
		ctx.lineWidth = 1.9;
		ctx.lineJoin = 'miter';
		ctx.stroke();
	}

	// 5. Stepped / wavy architectural contour lines with rectangular marker blocks
	for (let i = 0; i < 3; i++) {
		const isStepped = i === 2;
		const baseY = 125 + i * 118 + (Math.random() - 0.5) * 20;
		const p1 = Math.random() * Math.PI * 2;
		ctx.strokeStyle = isHall ? '#c8bfb0' : '#332b4f';
		ctx.lineWidth = 2.2;
		ctx.beginPath();

		if (isStepped) {
			let curY = baseY;
			ctx.moveTo(0, curY);
			const steps = 8;
			const stepW = W / steps;
			for (let s = 1; s <= steps; s++) {
				const sx = s * stepW;
				ctx.lineTo(sx, curY);
				if (s < steps) {
					curY = baseY + (Math.random() - 0.5) * 62;
					ctx.lineTo(sx, curY);
				} else {
					ctx.lineTo(W, baseY);
				}
			}
			ctx.stroke();
		} else {
			for (let x = 0; x <= W; x += 8) {
				const y = periodicY(x, baseY, 14, 2, p1, 7, 5, p1 * 1.4);
				if (x === 0) ctx.moveTo(x, y);
				else ctx.lineTo(x, y);
			}
			ctx.stroke();
		}

		ctx.fillStyle = isHall ? '#fab304' : '#2d2448';
		for (let m = 0; m < 5; m++) {
			const mx = ((m * 195 + 60 + Math.random() * 80) % (W - 30)) + 15;
			const my = isStepped ? baseY : periodicY(mx, baseY, 14, 2, p1, 7, 5, p1 * 1.4);
			ctx.fillRect(mx - 9, my - 5, 18, 5);
		}
	}

	// 6. Electric emerald-green ECG / heartbeat pulse spikes
	for (let i = 0; i < 4; i++) {
		const gx = 90 + i * 240 + (Math.random() - 0.5) * 90;
		const gy = 155 + (i % 3) * 95 + (Math.random() - 0.5) * 26;
		const amp = 22 + Math.random() * 24;
		ctx.beginPath();
		ctx.moveTo(gx - 54, gy);
		ctx.lineTo(gx - 18, gy);
		ctx.lineTo(gx - 10, gy - amp * 0.35);
		ctx.lineTo(gx - 3, gy + amp * 0.45);
		ctx.lineTo(gx + 5, gy - amp);
		ctx.lineTo(gx + 13, gy + amp * 0.85);
		ctx.lineTo(gx + 21, gy - amp * 0.25);
		ctx.lineTo(gx + 28, gy);
		ctx.lineTo(gx + 62, gy);
		ctx.strokeStyle = isHall ? '#34d36a' : '#239a34';
		ctx.lineWidth = 2.0;
		ctx.lineJoin = 'round';
		ctx.stroke();
	}

	// 7. Double grounding tracks near the lower hemisphere
	const trackY = 418 + (Math.random() - 0.5) * 14;
	const trackPhase = Math.random() * Math.PI * 2;
	for (const dy of [0, 10]) {
		ctx.beginPath();
		for (let x = 0; x <= W; x += 8) {
			const y = periodicY(x, trackY + dy, 6, 1, trackPhase, 3, 3, trackPhase);
			if (x === 0) ctx.moveTo(x, y);
			else ctx.lineTo(x, y);
		}
		ctx.strokeStyle = isHall ? '#8a6b48' : '#381e12';
		ctx.lineWidth = 3.0;
		ctx.stroke();
	}

	// 8. Signature S3 vertical crimson-red & gold/ochre stitched "ladder spine"
	const spineBaseX = 140 + Math.random() * 140;
	for (const offset of [0, W / 2]) {
		const sx = (spineBaseX + offset) % W;
		ctx.fillStyle = isHall ? '#d9382e' : '#c42420';
		ctx.fillRect(sx - 5, 42, 6, H - 84);
		ctx.strokeStyle = isHall ? '#fab304' : '#b98332';
		ctx.lineWidth = 2.2;
		ctx.beginPath();
		ctx.moveTo(sx + 6, 42);
		ctx.lineTo(sx + 6, H - 42);
		ctx.stroke();
		ctx.strokeStyle = isHall ? '#e5ddd0' : '#1f1b18';
		ctx.lineWidth = 1.6;
		for (let ty = 48; ty < H - 48; ty += 7) {
			const jitter = (Math.random() - 0.5) * 2.5;
			ctx.beginPath();
			ctx.moveTo(sx - 3 + jitter, ty);
			ctx.lineTo(sx + 10 + jitter, ty + (Math.random() - 0.5) * 1.4);
			ctx.stroke();
		}
	}

	// 9. Polar Padauk-gold & graphite cap bands
	ctx.fillStyle = isHall ? '#181716' : '#262422';
	ctx.fillRect(0, 0, W, 30);
	ctx.fillRect(0, H - 30, W, 30);
	ctx.fillStyle = '#fab304';
	ctx.fillRect(0, 30, W, 14);
	ctx.fillRect(0, H - 44, W, 14);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	return tex;
}

/** Original Padauk Studio companion droid dome head texture. */
export function createDroidHeadTexture(
	THREE: THREEModule,
	theme: DroidTheme = 'studio'
): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 256);
	const isHall = theme === 'hall';

	// Dome base (anodized dark graphite in Hallway, warm satin ivory in Studio)
	ctx.fillStyle = isHall ? '#2b2927' : '#f0eae0';
	ctx.fillRect(0, 0, 512, 256);

	// Top metallic crown cap
	ctx.fillStyle = isHall ? '#1a1918' : '#33302d';
	ctx.fillRect(0, 0, 512, 44);
	ctx.fillStyle = isHall ? '#5c5750' : '#b9b3a8';
	ctx.fillRect(0, 44, 512, 12);

	// Signature Padauk Gold upper band
	ctx.fillStyle = '#fab304';
	ctx.fillRect(0, 62, 512, 24);

	// Subtle vertical dome seam lines
	ctx.strokeStyle = isHall ? 'rgba(240, 232, 218, 0.16)' : 'rgba(54, 48, 42, 0.28)';
	ctx.lineWidth = 2;
	for (let x = 0; x < 512; x += 64) {
		ctx.beginPath();
		ctx.moveTo(x, 44);
		ctx.lineTo(x, 256);
		ctx.stroke();
	}

	// Lower Padauk-gold segmented collar blocks & teal studio accent strips
	for (let x = 24; x < 512; x += 96) {
		ctx.fillStyle = '#e5a100';
		ctx.fillRect(x, 204, 52, 22);
		ctx.fillStyle = '#2dd4bf';
		ctx.fillRect(x + 62, 210, 14, 5);
		ctx.fillRect(x + 62, 219, 14, 5);
	}

	// Dark anodized bottom rim band
	ctx.fillStyle = '#181716';
	ctx.fillRect(0, 232, 512, 24);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/**
 * Swirling cosmic universe portal texture revealed behind the opening Home Studio door:
 * deep indigo-obsidian space, luminous violet & Padauk-gold nebula clouds, spiral stardust,
 * and crisp starlight.
 */
export function createUniversePortalTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const W = 512;
	const H = 512;
	const [canvas, ctx] = makeCanvas(W, H);

	// Deep cosmic void radial gradient
	const bg = ctx.createRadialGradient(256, 256, 12, 256, 256, 260);
	bg.addColorStop(0, '#2a1848');
	bg.addColorStop(0.32, '#130d2e');
	bg.addColorStop(0.7, '#08091a');
	bg.addColorStop(1, '#04040c');
	ctx.fillStyle = bg;
	ctx.fillRect(0, 0, W, H);

	// Soft nebula clouds (violet, teal-cyan, and Padauk gold)
	const nebulae: Array<[number, number, number, string]> = [
		[256, 256, 170, 'rgba(130, 76, 224, 0.34)'],
		[190, 210, 125, 'rgba(42, 168, 218, 0.28)'],
		[318, 295, 130, 'rgba(250, 179, 4, 0.24)'],
		[270, 185, 95, 'rgba(218, 92, 168, 0.22)'],
		[225, 325, 105, 'rgba(64, 118, 232, 0.24)']
	];
	for (const [x, y, r, col] of nebulae) {
		const g = ctx.createRadialGradient(x, y, 4, x, y, r);
		g.addColorStop(0, col);
		g.addColorStop(1, 'rgba(0, 0, 0, 0)');
		ctx.fillStyle = g;
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fill();
	}

	// Luminous spiral galaxy arms radiating from the portal center
	for (let arm = 0; arm < 3; arm++) {
		const baseA = (arm / 3) * Math.PI * 2;
		for (let i = 0; i < 110; i++) {
			const t = i / 110;
			const angle = baseA + t * Math.PI * 3.1;
			const rad = 12 + t * 215;
			const sx = 256 + Math.cos(angle) * rad + ((i * 19) % 14 - 7);
			const sy = 256 + Math.sin(angle) * rad + ((i * 23) % 14 - 7);
			const size = (1 - t * 0.65) * (1.8 + (i % 3));
			ctx.fillStyle =
				i % 3 === 0
					? `rgba(255, 222, 128, ${0.65 - t * 0.45})`
					: i % 3 === 1
						? `rgba(176, 226, 255, ${0.6 - t * 0.4})`
						: `rgba(218, 178, 255, ${0.55 - t * 0.4})`;
			ctx.beginPath();
			ctx.arc(sx, sy, size, 0, Math.PI * 2);
			ctx.fill();
		}
	}

	// Crisp background starfield
	for (let i = 0; i < 260; i++) {
		const x = (i * 137 + (i % 7) * 29) % W;
		const y = (i * 211 + (i % 11) * 17) % H;
		const r = i % 15 === 0 ? 2.1 : i % 5 === 0 ? 1.3 : 0.8;
		ctx.fillStyle = i % 9 === 0 ? '#ffe5a3' : i % 7 === 0 ? '#b8e4ff' : '#ffffff';
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fill();
	}

	// Bright cosmic core bloom
	const core = ctx.createRadialGradient(256, 256, 2, 256, 256, 56);
	core.addColorStop(0, 'rgba(255, 246, 214, 0.92)');
	core.addColorStop(0.35, 'rgba(250, 179, 4, 0.48)');
	core.addColorStop(0.7, 'rgba(146, 98, 255, 0.22)');
	core.addColorStop(1, 'rgba(0, 0, 0, 0)');
	ctx.fillStyle = core;
	ctx.beginPath();
	ctx.arc(256, 256, 56, 0, Math.PI * 2);
	ctx.fill();

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}
