import type * as ThreeTypes from 'three';

type THREEModule = typeof ThreeTypes;

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
	const canvas = document.createElement('canvas');
	canvas.width = w;
	canvas.height = h;
	const ctx = canvas.getContext('2d')!;
	return [canvas, ctx];
}

/** Warm wide-plank teak/oak floorboards with subtle wood grain and studio paint flecks. */
export function createWoodFloorTexture(THREE: THREEModule, maxAniso: number): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(1024, 1024);

	ctx.fillStyle = '#7e5838';
	ctx.fillRect(0, 0, 1024, 1024);

	const planks = 8;
	const plankH = 1024 / planks;

	for (let p = 0; p < planks; p++) {
		const y = p * plankH;
		// Subtle plank-to-plank warmth variation
		const toneShift = ((p * 37) % 19) - 9;
		const r = Math.min(255, Math.max(0, 134 + toneShift));
		const g = Math.min(255, Math.max(0, 94 + Math.round(toneShift * 0.7)));
		const b = Math.min(255, Math.max(0, 60 + Math.round(toneShift * 0.5)));
		ctx.fillStyle = `rgb(${r},${g},${b})`;
		ctx.fillRect(0, y, 1024, plankH - 2);

		// Organic wood grain streaks
		for (let i = 0; i < 42; i++) {
			const gy = y + ((i * 29 + p * 17) % (plankH - 4)) + 1;
			ctx.fillStyle = i % 2 === 0 ? 'rgba(55, 32, 16, 0.11)' : 'rgba(220, 178, 128, 0.08)';
			ctx.fillRect(0, gy, 1024, 1 + (i % 3));
		}

		// Plank butt-joint seam
		const jointX = ((p * 313 + 180) % 860) + 80;
		ctx.fillStyle = 'rgba(38, 22, 10, 0.45)';
		ctx.fillRect(jointX, y, 2, plankH);

		// Horizontal seam between planks
		ctx.fillStyle = 'rgba(34, 20, 10, 0.52)';
		ctx.fillRect(0, y + plankH - 2, 1024, 2);
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(4, 3.2);
	tex.anisotropy = maxAniso;
	return tex;
}

/** Warm sunlit apartment lime-plaster wall texture. */
export function createPlasterWallTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);

	ctx.fillStyle = '#ece4d7';
	ctx.fillRect(0, 0, 512, 512);

	// Soft mottled limewash clouds
	for (let i = 0; i < 120; i++) {
		const x = (i * 97) % 512;
		const y = (i * 151) % 512;
		const rad = 28 + (i % 45);
		const grad = ctx.createRadialGradient(x, y, 2, x, y, rad);
		const warm = i % 2 === 0 ? 'rgba(218, 204, 182, 0.14)' : 'rgba(255, 250, 240, 0.14)';
		grad.addColorStop(0, warm);
		grad.addColorStop(1, 'rgba(236, 228, 215, 0)');
		ctx.fillStyle = grad;
		ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
	}

	// Fine plaster grain
	for (let i = 0; i < 1600; i++) {
		const x = (i * 73) % 512;
		const y = (i * 139) % 512;
		ctx.fillStyle = i % 3 === 0 ? 'rgba(120, 104, 84, 0.05)' : 'rgba(255, 255, 255, 0.05)';
		ctx.fillRect(x, y, 2, 1);
	}

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	tex.wrapS = THREE.RepeatWrapping;
	tex.wrapT = THREE.RepeatWrapping;
	tex.repeat.set(3, 1.5);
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

/** Golden afternoon sky & sunlit exterior window gradient. */
export function createGoldenSkyTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);
	const grad = ctx.createLinearGradient(0, 0, 0, 512);
	grad.addColorStop(0, '#ffd48a');
	grad.addColorStop(0.35, '#ffe8b8');
	grad.addColorStop(0.7, '#fff4dc');
	grad.addColorStop(1, '#f4d39c');
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 512, 512);

	// Soft sun halo
	const sun = ctx.createRadialGradient(340, 150, 12, 340, 150, 200);
	sun.addColorStop(0, 'rgba(255, 252, 235, 0.95)');
	sun.addColorStop(0.45, 'rgba(255, 220, 140, 0.45)');
	sun.addColorStop(1, 'rgba(255, 210, 120, 0)');
	ctx.fillStyle = sun;
	ctx.fillRect(0, 0, 512, 512);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
	return tex;
}

/** Soft radial contact shadow texture for grounding furniture and leaning canvases. */
export function createContactShadowTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(256, 256);
	const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
	grad.addColorStop(0, 'rgba(30, 18, 10, 0.36)');
	grad.addColorStop(0.55, 'rgba(30, 18, 10, 0.16)');
	grad.addColorStop(1, 'rgba(30, 18, 10, 0)');
	ctx.fillStyle = grad;
	ctx.fillRect(0, 0, 256, 256);

	const tex = new THREE.CanvasTexture(canvas);
	return tex;
}

/** Soft golden sunlight patch cast on floorboards from the window. */
export function createSunPatchTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(512, 512);
	const grad = ctx.createLinearGradient(0, 0, 0, 512);
	grad.addColorStop(0, 'rgba(255, 224, 150, 0.34)');
	grad.addColorStop(0.65, 'rgba(255, 214, 130, 0.18)');
	grad.addColorStop(1, 'rgba(255, 205, 110, 0)');
	ctx.fillStyle = grad;
	ctx.fillRect(28, 18, 456, 476);

	// Soft window mullion shadows across the sun patch
	ctx.clearRect(248, 0, 16, 512);
	ctx.clearRect(0, 228, 512, 16);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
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

/** Layered Kalaw foggy morning mountain range & cool-misty highland sky backdrop. */
export function createKalawMountainsTexture(THREE: THREEModule): ThreeTypes.CanvasTexture {
	const [canvas, ctx] = makeCanvas(1024, 512);

	// Cool misty Kalaw morning sky (soft silver-blue fading into pale morning mist)
	const sky = ctx.createLinearGradient(0, 0, 0, 512);
	sky.addColorStop(0, '#96a9b8');
	sky.addColorStop(0.32, '#bcc8d0');
	sky.addColorStop(0.58, '#d4dad9');
	sky.addColorStop(1, '#cfd4d2');
	ctx.fillStyle = sky;
	ctx.fillRect(0, 0, 1024, 512);

	// Soft pale morning sun diffusing weakly through thick highland fog
	const sun = ctx.createRadialGradient(710, 145, 10, 710, 145, 220);
	sun.addColorStop(0, 'rgba(255, 246, 226, 0.72)');
	sun.addColorStop(0.38, 'rgba(232, 226, 212, 0.32)');
	sun.addColorStop(1, 'rgba(210, 218, 220, 0)');
	ctx.fillStyle = sun;
	ctx.fillRect(0, 0, 1024, 512);

	const drawRidge = (
		points: Array<[number, number]>,
		topColor: string,
		bottomColor: string
	) => {
		const minY = Math.min(...points.map((p) => p[1]));
		const grad = ctx.createLinearGradient(0, minY, 0, 512);
		grad.addColorStop(0, topColor);
		grad.addColorStop(1, bottomColor);
		ctx.fillStyle = grad;
		ctx.beginPath();
		ctx.moveTo(0, 512);
		for (const [x, y] of points) {
			ctx.lineTo(x, y);
		}
		ctx.lineTo(1024, 512);
		ctx.closePath();
		ctx.fill();
	};

	// Distant Shan highland ridge (cool misty blue-grey)
	drawRidge(
		[
			[0, 265],
			[120, 215],
			[250, 240],
			[400, 188],
			[560, 224],
			[720, 178],
			[880, 216],
			[1024, 195]
		],
		'rgba(116, 134, 148, 0.56)',
		'rgba(202, 210, 214, 0.88)'
	);

	// Midground pine-covered mountain ridge
	drawRidge(
		[
			[0, 315],
			[150, 260],
			[310, 295],
			[470, 248],
			[640, 286],
			[810, 236],
			[940, 272],
			[1024, 255]
		],
		'rgba(66, 88, 86, 0.78)',
		'rgba(164, 176, 176, 0.94)'
	);

	// Closer valley slope
	drawRidge(
		[
			[0, 372],
			[180, 332],
			[360, 368],
			[540, 340],
			[740, 362],
			[900, 324],
			[1024, 348]
		],
		'rgba(44, 66, 58, 0.88)',
		'rgba(128, 142, 138, 0.96)'
	);

	// Thick Kalaw morning valley fog veil over the lower half
	const fogVeil = ctx.createLinearGradient(0, 285, 0, 512);
	fogVeil.addColorStop(0, 'rgba(218, 224, 224, 0)');
	fogVeil.addColorStop(0.5, 'rgba(218, 224, 224, 0.52)');
	fogVeil.addColorStop(1, 'rgba(214, 220, 220, 0.78)');
	ctx.fillStyle = fogVeil;
	ctx.fillRect(0, 285, 1024, 227);

	const tex = new THREE.CanvasTexture(canvas);
	tex.colorSpace = THREE.SRGBColorSpace;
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
