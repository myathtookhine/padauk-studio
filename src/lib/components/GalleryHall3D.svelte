<script lang="ts">
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import ArrowRight from 'phosphor-svelte/lib/ArrowRight';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import Cube from 'phosphor-svelte/lib/Cube';
	import SquaresFour from 'phosphor-svelte/lib/SquaresFour';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { galleryView } from '$lib/stores/galleryView.svelte';
	import { artworkTransition, type FlyerRect } from '$lib/stores/artworkTransition.svelte';
	import { isUntitledArtwork } from '$lib/utils/artwork';
	import type { Artwork, Locale } from '$types/studio';
	import type * as ThreeTypes from 'three';

	interface Props {
		artworks: Artwork[];
		onSwitchToGrid: () => void;
		onReady?: () => void;
	}

	let { artworks, onSwitchToGrid, onReady }: Props = $props();

	let mountEl = $state<HTMLDivElement | null>(null);
	let veilHidden = $state(artworkTransition.active?.direction === 'to-hall');
	let sceneReady = $state(artworkTransition.active?.direction === 'to-hall');
	let loadedTextures = $state(0);
	let totalTextures = $state(0);
	let showLoader = $state(false);
	let isDragging = $state(false);
	let isHoveringPrint = $state(false);
	let focusedArtwork = $state<Artwork | null>(null);
	let cursorPillVisible = $state(false);
	let cursorPillX = $state(0);
	let cursorPillY = $state(0);
	let isSmallScreen = $state(false);

	interface SlotMeta {
		artwork: Artwork;
		wall: 'outer' | 'inner';
		angle: number;
		pw: number;
		ph: number;
		mesh: ThreeTypes.Mesh;
	}

	interface CameraPose {
		th: number;
		r: number;
		yaw: number;
		y: number;
		pitch: number;
	}

	// Hooks exposed from the WebGL effect so buttons/keys can drive the hall
	let stepHallFn: ((dir: 1 | -1) => void) | null = null;
	let stepBackFn: (() => void) | null = null;
	let openFocusedFn: (() => void) | null = null;
	let rebuildLabelsFn: ((locale: Locale) => void) | null = null;

	const focusedTitle = $derived(
		focusedArtwork
			? isUntitledArtwork(focusedArtwork)
				? i18n.t.gallery.untitled
				: i18n.pick(focusedArtwork.title_en, focusedArtwork.title_my)
			: ''
	);

	// Re-draw 3D canvas wall labels whenever user switches EN / MM
	$effect(() => {
		const loc = i18n.locale;
		rebuildLabelsFn?.(loc);
	});

	function openArtworkDetail(art: Artwork, fromRect?: FlyerRect | null) {
		galleryView.setLastArtworkId(art.id);
		const coverUrl = art.images?.[0]?.url;
		const reduced =
			browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		if (!reduced && fromRect && coverUrl && fromRect.width > 10 && fromRect.height > 10) {
			artworkTransition.startToDetail({
				artwork: art,
				categories: galleryView.cachedCategories,
				imageUrl: coverUrl,
				alt: isUntitledArtwork(art) ? i18n.t.gallery.untitled : i18n.pick(art.title_en, art.title_my),
				fromRect
			});
			// Let the dark backdrop smoothly cover the 3D room before unmounting the canvas
			setTimeout(() => {
				artworkTransition.markWaitingTarget();
				goto(`/artworks/${art.slug}`);
			}, 150);
			return;
		}

		goto(`/artworks/${art.slug}`);
	}

	function createVerticalGradientTexture(
		THREE: typeof ThreeTypes,
		stops: Array<[number, string]>
	): ThreeTypes.CanvasTexture {
		const canvas = document.createElement('canvas');
		canvas.width = 4;
		canvas.height = 256;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			const grad = ctx.createLinearGradient(0, 0, 0, 256);
			for (const [pos, col] of stops) grad.addColorStop(pos, col);
			ctx.fillStyle = grad;
			ctx.fillRect(0, 0, 4, 256);
		}
		const tex = new THREE.CanvasTexture(canvas);
		tex.colorSpace = THREE.SRGBColorSpace;
		tex.needsUpdate = true;
		return tex;
	}

	function createFloorTexture(
		THREE: typeof ThreeTypes,
		innerRadiusRatio: number
	): ThreeTypes.CanvasTexture {
		const canvas = document.createElement('canvas');
		canvas.width = 1024;
		canvas.height = 1024;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			const grad = ctx.createRadialGradient(
				512,
				512,
				512 * innerRadiusRatio,
				512,
				512,
				512
			);
			grad.addColorStop(0, '#121212');
			grad.addColorStop(0.55, '#1d1c19');
			grad.addColorStop(1, '#141414');
			ctx.fillStyle = grad;
			ctx.fillRect(0, 0, 1024, 1024);
		}
		const tex = new THREE.CanvasTexture(canvas);
		tex.colorSpace = THREE.SRGBColorSpace;
		tex.needsUpdate = true;
		return tex;
	}

	function createSpotlightTexture(THREE: typeof ThreeTypes): ThreeTypes.CanvasTexture {
		const canvas = document.createElement('canvas');
		canvas.width = 256;
		canvas.height = 512;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			ctx.save();
			ctx.translate(128, 186);
			ctx.scale(1, 1.3);
			const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, 128);
			grad.addColorStop(0, 'rgba(250, 189, 52, 0.86)');
			grad.addColorStop(0.32, 'rgba(250, 179, 4, 0.44)');
			grad.addColorStop(0.66, 'rgba(250, 179, 4, 0.14)');
			grad.addColorStop(1, 'rgba(250, 179, 4, 0)');
			ctx.fillStyle = grad;
			ctx.fillRect(-128, -186, 256, 512);
			ctx.restore();

			// Vertical mask so warm gallery light pours downward from top of frame
			ctx.globalCompositeOperation = 'destination-in';
			const mask = ctx.createLinearGradient(0, 0, 0, 512);
			mask.addColorStop(0, 'rgba(255,255,255,1)');
			mask.addColorStop(0.4, 'rgba(255,255,255,1)');
			mask.addColorStop(0.7, 'rgba(255,255,255,0.16)');
			mask.addColorStop(0.9, 'rgba(255,255,255,0)');
			mask.addColorStop(1, 'rgba(255,255,255,0)');
			ctx.fillStyle = mask;
			ctx.fillRect(0, 0, 256, 512);
		}
		const tex = new THREE.CanvasTexture(canvas);
		tex.colorSpace = THREE.SRGBColorSpace;
		tex.needsUpdate = true;
		return tex;
	}

	function createShadowTexture(THREE: typeof ThreeTypes): ThreeTypes.CanvasTexture {
		const canvas = document.createElement('canvas');
		canvas.width = 256;
		canvas.height = 256;
		const ctx = canvas.getContext('2d');
		if (ctx) {
			const grad = ctx.createRadialGradient(128, 128, 32, 128, 128, 128);
			grad.addColorStop(0, 'rgba(0, 0, 0, 0.56)');
			grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
			grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
			ctx.fillStyle = grad;
			ctx.fillRect(0, 0, 256, 256);
		}
		const tex = new THREE.CanvasTexture(canvas);
		tex.needsUpdate = true;
		return tex;
	}

	function drawLabelCanvas(
		canvas: HTMLCanvasElement,
		artwork: Artwork,
		locale: Locale
	) {
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.clearRect(0, 0, canvas.width, canvas.height);

		const pickText = (en?: string | null, my?: string | null) => {
			const e = en?.trim() ?? '';
			const m = my?.trim() ?? '';
			return locale === 'my' ? m || e : e || m;
		};

		const untitled = isUntitledArtwork(artwork);
		const title = untitled
			? locale === 'my'
				? 'အမည်မဲ့'
				: 'Untitled'
			: pickText(artwork.title_en, artwork.title_my);
		const medium = pickText(artwork.medium_en, artwork.medium_my);
		const metaParts = [medium, artwork.year ? String(artwork.year) : ''].filter(Boolean);
		const metaLine = metaParts.join(' · ') || studioConfig.name;

		// Truncate gracefully so long titles never clip harshly
		const clipText = (text: string, maxW: number) => {
			if (ctx.measureText(text).width <= maxW) return text;
			let out = text;
			while (out.length > 3 && ctx.measureText(`${out}…`).width > maxW) {
				out = out.slice(0, -1);
			}
			return `${out.trimEnd()}…`;
		};

		ctx.textBaseline = 'alphabetic';
		ctx.fillStyle = untitled ? 'rgba(245, 245, 245, 0.62)' : '#F5F5F5';
		ctx.font = untitled
			? 'italic 500 52px "Space Grotesk", "Noto Sans Myanmar", sans-serif'
			: '600 54px "Space Grotesk", "Noto Sans Myanmar", sans-serif';
		ctx.fillText(clipText(title, 580), 24, 92);

		ctx.fillStyle = 'rgba(250, 179, 4, 0.88)';
		ctx.font = '500 32px "Inter", "Noto Sans Myanmar", sans-serif';
		ctx.fillText(clipText(metaLine, 580), 24, 154);

		if (artwork.dimensions) {
			ctx.fillStyle = 'rgba(245, 245, 245, 0.45)';
			ctx.font = '400 26px "Inter", system-ui, sans-serif';
			ctx.fillText(clipText(artwork.dimensions, 580), 24, 204);
		}
	}

	function computeFrameSize(artwork: Artwork): { pw: number; ph: number } {
		const img = artwork.images?.[0];
		const rawAspect = img?.width && img?.height ? img.width / img.height : 4 / 5;
		const aspect = Math.max(0.58, Math.min(1.75, rawAspect));

		const MAX_W = 1.76;
		const MAX_H = 1.76;
		let pw: number;
		let ph: number;

		if (aspect >= 1) {
			pw = MAX_W;
			ph = Math.max(1.0, MAX_W / aspect);
		} else {
			ph = MAX_H;
			pw = Math.max(1.0, MAX_H * aspect);
		}
		return { pw, ph };
	}

	$effect(() => {
		if (!browser || !mountEl || artworks.length === 0) return;

		const container = mountEl;
		const currentArtworks = [...artworks];
		let disposed = false;
		let cleanupScene: (() => void) | null = null;

		(async () => {
			try {
				const THREE = await import('three');
				if (disposed || !container) return;

				const smallMq = window.matchMedia(
					'(max-width: 819px), ((orientation: portrait) and (max-width: 1100px)), ((orientation: landscape) and (max-height: 500px))'
				);
				const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
				isSmallScreen = smallMq.matches;

				let renderer: ThreeTypes.WebGLRenderer;
				try {
					renderer = new THREE.WebGLRenderer({
						antialias: true,
						powerPreference: 'high-performance'
					});
				} catch {
					onSwitchToGrid();
					return;
				}

				renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
				renderer.outputColorSpace = THREE.SRGBColorSpace;
				renderer.toneMapping = THREE.NoToneMapping;
				renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
				container.appendChild(renderer.domElement);

				const scene = new THREE.Scene();
				scene.background = new THREE.Color('#1a1a1a');
				scene.fog = new THREE.Fog('#1a1a1a', 10, 46);

				const getFov = (w: number, h: number) => (w >= h ? 56 : 52);
				const initW = container.clientWidth || window.innerWidth;
				const initH = container.clientHeight || window.innerHeight;
				const camera = new THREE.PerspectiveCamera(getFov(initW, initH), initW / Math.max(1, initH), 0.05, 100);

				// Ring corridor geometry — dynamically expands gently if gallery exceeds 36 artworks
				const OUTER_SLOTS = Math.max(36, Math.min(72, currentArtworks.length));
				const R = Math.max(18, (OUTER_SLOTS * 3.14) / (Math.PI * 2));
				const RIN = R - 5.8;
				const INNER_SLOTS = Math.max(24, Math.round((RIN / R) * OUTER_SLOTS));
				const H = 6.2;
				const PY = 1.98;
				const STEP = (Math.PI * 2) / OUTER_SLOTS;

				const disposables: Array<{ dispose: () => void }> = [];
				const track = <T extends { dispose: () => void }>(res: T): T => {
					disposables.push(res);
					return res;
				};

				// Outer curved wall
				const outerWallTex = track(
					createVerticalGradientTexture(THREE, [
						[0, '#131313'],
						[0.2, '#232323'],
						[0.62, '#222222'],
						[0.86, '#1c1c1c'],
						[1, '#111111']
					])
				);
				const outerWallGeo = track(new THREE.CylinderGeometry(R, R, H, 160, 1, true));
				const outerWallMat = track(
					new THREE.MeshBasicMaterial({ map: outerWallTex, side: THREE.BackSide })
				);
				const outerWall = new THREE.Mesh(outerWallGeo, outerWallMat);
				outerWall.position.y = H / 2;
				scene.add(outerWall);

				// Inner curved pillar
				const innerWallTex = track(
					createVerticalGradientTexture(THREE, [
						[0, '#151515'],
						[0.3, '#262626'],
						[0.8, '#212121'],
						[1, '#121212']
					])
				);
				const innerWallGeo = track(new THREE.CylinderGeometry(RIN, RIN, H, 120, 1, true));
				const innerWallMat = track(
					new THREE.MeshBasicMaterial({ map: innerWallTex, side: THREE.FrontSide })
				);
				const innerWall = new THREE.Mesh(innerWallGeo, innerWallMat);
				innerWall.position.y = H / 2;
				scene.add(innerWall);

				// Floor & Ceiling
				const floorTex = track(createFloorTexture(THREE, RIN / R));
				const floorGeo = track(new THREE.CircleGeometry(R, 160));
				const floorMat = track(new THREE.MeshBasicMaterial({ map: floorTex }));
				const floor = new THREE.Mesh(floorGeo, floorMat);
				floor.rotation.x = -Math.PI / 2;
				scene.add(floor);

				const ceilGeo = track(new THREE.CircleGeometry(R, 160));
				const ceilMat = track(
					new THREE.MeshBasicMaterial({ color: '#171717', side: THREE.BackSide })
				);
				const ceiling = new THREE.Mesh(ceilGeo, ceilMat);
				ceiling.rotation.x = -Math.PI / 2;
				ceiling.position.y = H;
				scene.add(ceiling);

				// Shared materials & textures
				const glowTex = track(createSpotlightTexture(THREE));
				const shadowTex = track(createShadowTexture(THREE));
				const glowMat = track(
					new THREE.MeshBasicMaterial({
						map: glowTex,
						transparent: true,
						depthWrite: false,
						fog: true
					})
				);
				const shadowMat = track(
					new THREE.MeshBasicMaterial({
						map: shadowTex,
						transparent: true,
						depthWrite: false
					})
				);
				const frameMat = track(new THREE.MeshBasicMaterial({ color: '#b98a2f' }));
				const innerMatteMat = track(new THREE.MeshBasicMaterial({ color: '#191919' }));
				const placeholderMat = track(new THREE.MeshBasicMaterial({ color: '#242424' }));
				const hitPadMat = track(
					new THREE.MeshBasicMaterial({
						transparent: true,
						opacity: 0,
						depthWrite: false
					})
				);

				// Unique artwork texture cache (loads each painting image only ONCE)
				const textureLoader = new THREE.TextureLoader();
				textureLoader.setCrossOrigin('anonymous');
				const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

				const artMaterials = new Map<string, ThreeTypes.MeshBasicMaterial>();
				const labelEntries: Array<{
					artwork: Artwork;
					canvas: HTMLCanvasElement;
					texture: ThreeTypes.CanvasTexture;
				}> = [];

				// Determine which unique artworks are immediately visible in front of the camera
				// so the room opens as soon as everything visible is painted (zero blank paintings, much faster reveal!)
				const innerOffset = Math.max(1, Math.floor(currentArtworks.length / 2));
				const visiblePriorityIds = new Set<string>();
				const previewOuterCount = Math.min(currentArtworks.length, 4);
				for (let i = 0; i < previewOuterCount; i++) {
					visiblePriorityIds.add(currentArtworks[i % currentArtworks.length].id);
				}
				const previewInnerCount = Math.min(currentArtworks.length, 3);
				for (let i = 0; i < previewInnerCount; i++) {
					visiblePriorityIds.add(currentArtworks[(i + innerOffset) % currentArtworks.length].id);
				}
				if (galleryView.lastArtworkId) {
					visiblePriorityIds.add(galleryView.lastArtworkId);
				}

				let texturesLoadedCount = 0;
				const totalUniqueTextures = currentArtworks.length;
				loadedTextures = 0;
				totalTextures = visiblePriorityIds.size || totalUniqueTextures;
				showLoader = false;
				let entranceStarted = false;
				const loadedArtIds = new Set<string>();
				let returnLandingDone = false;
				let triggerReturnLandingFn: (() => void) | null = null;

				const loaderDelayTimer = setTimeout(() => {
					if (!entranceStarted && !disposed) {
						showLoader = true;
					}
				}, 120);

				const countPriorityLoaded = () => {
					let n = 0;
					for (const id of visiblePriorityIds) {
						if (loadedArtIds.has(id)) n += 1;
					}
					return n;
				};

				const markTextureDone = (artId: string) => {
					loadedArtIds.add(artId);
					texturesLoadedCount += 1;
					loadedTextures = countPriorityLoaded();
					if (triggerReturnLandingFn && !returnLandingDone) {
						triggerReturnLandingFn();
					}
					maybeStartEntrance();
				};

				const maybeStartEntrance = () => {
					if (entranceStarted || disposed) return;
					if (
						countPriorityLoaded() >= visiblePriorityIds.size ||
						texturesLoadedCount >= totalUniqueTextures
					) {
						startEntrance();
					}
				};

				// Load visible front-of-camera artworks first so they paint immediately
				const orderedArtworks = [
					...currentArtworks.filter((a) => visiblePriorityIds.has(a.id)),
					...currentArtworks.filter((a) => !visiblePriorityIds.has(a.id))
				];

				for (const art of orderedArtworks) {
					const coverUrl = art.images?.[0]?.url;
					if (!coverUrl) {
						artMaterials.set(art.id, placeholderMat);
						loadedArtIds.add(art.id);
						texturesLoadedCount += 1;
						loadedTextures = countPriorityLoaded();
						continue;
					}

					const mat = track(new THREE.MeshBasicMaterial({ color: '#262626' }));
					artMaterials.set(art.id, mat);

					textureLoader.load(
						coverUrl,
						(tex) => {
							if (disposed) {
								tex.dispose();
								return;
							}
							track(tex);
							tex.colorSpace = THREE.SRGBColorSpace;
							tex.anisotropy = maxAniso;
							mat.map = tex;
							mat.color.set('#ffffff');
							mat.needsUpdate = true;
							markTextureDone(art.id);
						},
						undefined,
						() => {
							markTextureDone(art.id);
						}
					);
				}

				// Build curved glow plane geometry helper
				const createCurvedGlowGeo = (
					pw: number,
					ph: number,
					wallRadius: number,
					sign: 1 | -1
				) => {
					const geo = track(new THREE.PlaneGeometry(pw * 1.75, ph * 1.6, 32, 1));
					const pos = geo.attributes.position;
					for (let i = 0; i < pos.count; i++) {
						const x = pos.getX(i);
						const clampedX = Math.min(Math.abs(x), wallRadius - 0.1);
						const zBend = sign * (wallRadius - Math.sqrt(wallRadius * wallRadius - clampedX * clampedX));
						pos.setZ(i, zBend);
					}
					pos.needsUpdate = true;
					return geo;
				};

				// Build unique label textures per artwork (reused across slots)
				const labelMaterialMap = new Map<string, ThreeTypes.MeshBasicMaterial>();
				for (const art of currentArtworks) {
					const canvas = document.createElement('canvas');
					canvas.width = 640;
					canvas.height = 240;
					drawLabelCanvas(canvas, art, i18n.locale);
					const tex = track(new THREE.CanvasTexture(canvas));
					tex.colorSpace = THREE.SRGBColorSpace;
					tex.anisotropy = maxAniso;
					const mat = track(
						new THREE.MeshBasicMaterial({
							map: tex,
							transparent: true,
							depthWrite: false
						})
					);
					labelMaterialMap.set(art.id, mat);
					labelEntries.push({ artwork: art, canvas, texture: tex });
				}

				rebuildLabelsFn = (loc: Locale) => {
					for (const entry of labelEntries) {
						drawLabelCanvas(entry.canvas, entry.artwork, loc);
						entry.texture.needsUpdate = true;
					}
				};

				// Re-draw labels once web fonts have finished loading
				if (document.fonts?.ready) {
					document.fonts.ready.then(() => {
						if (!disposed) rebuildLabelsFn?.(i18n.locale);
					});
				}

				const slots: SlotMeta[] = [];
				const raycastTargets: ThreeTypes.Mesh[] = [];

				const mountSlot = (
					artwork: Artwork,
					wall: 'outer' | 'inner',
					angle: number
				) => {
					const { pw, ph } = computeFrameSize(artwork);
					const group = new THREE.Group();
					const radius = wall === 'outer' ? R - 0.02 : RIN + 0.02;
					const px = radius * Math.cos(angle);
					const pz = radius * Math.sin(angle);
					group.position.set(px, 0, pz);

					if (wall === 'outer') {
						group.lookAt(0, 0, 0);
					} else {
						group.lookAt(px * 2, 0, pz * 2);
					}

					// 1. Curved warm Padauk gold spotlight glow
					const glowGeo = createCurvedGlowGeo(pw, ph, radius, wall === 'outer' ? 1 : -1);
					const glowMesh = new THREE.Mesh(glowGeo, glowMat);
					glowMesh.position.set(0, PY + 0.276 * ph, 0.005);
					group.add(glowMesh);

					// 2. Soft drop shadow
					const shadowGeo = track(new THREE.PlaneGeometry(pw * 1.24, ph * 1.18));
					const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
					shadowMesh.position.set(0.04, PY - 0.05, 0.01);
					group.add(shadowMesh);

					// 3. Antique Padauk gold frame + dark inner bevel
					const frameGeo = track(new THREE.BoxGeometry(pw + 0.075, ph + 0.075, 0.055));
					const frameMesh = new THREE.Mesh(frameGeo, frameMat);
					frameMesh.position.set(0, PY, 0.042);
					group.add(frameMesh);

					const matteGeo = track(new THREE.BoxGeometry(pw + 0.024, ph + 0.024, 0.062));
					const matteMesh = new THREE.Mesh(matteGeo, innerMatteMat);
					matteMesh.position.set(0, PY, 0.044);
					group.add(matteMesh);

					// 4. Artwork plane
					const printGeo = track(new THREE.PlaneGeometry(pw, ph));
					const printMat = artMaterials.get(artwork.id) ?? placeholderMat;
					const printMesh = new THREE.Mesh(printGeo, printMat);
					printMesh.position.set(0, PY, 0.077);
					group.add(printMesh);

					// 5. Wall label aligned with painting's left edge
					const labelW = 0.96;
					const labelH = (labelW * 240) / 640;
					const labelGeo = track(new THREE.PlaneGeometry(labelW, labelH));
					const labelMat = labelMaterialMap.get(artwork.id);
					let labelMesh: ThreeTypes.Mesh | null = null;
					if (labelMat) {
						labelMesh = new THREE.Mesh(labelGeo, labelMat);
						labelMesh.position.set(-pw / 2 + labelW / 2, PY - ph / 2 - 0.34, 0.022);
						group.add(labelMesh);
					}

					// 6. Forgiving invisible tap hitbox extending around frame for easier mobile tapping
					const hitPadGeo = track(new THREE.PlaneGeometry(pw + 0.34, ph + 0.34));
					const hitPadMesh = new THREE.Mesh(hitPadGeo, hitPadMat);
					hitPadMesh.position.set(0, PY, 0.08);
					group.add(hitPadMesh);

					scene.add(group);

					const slot: SlotMeta = { artwork, wall, angle, pw, ph, mesh: printMesh };
					printMesh.userData.slot = slot;
					hitPadMesh.userData.slot = slot;
					slots.push(slot);
					raycastTargets.push(printMesh, hitPadMesh);
					if (labelMesh) {
						labelMesh.userData.slot = slot;
						raycastTargets.push(labelMesh);
					}
				};

				// Populate Outer wall (36+ slots) and Inner wall (24+ slots)
				for (let s = 0; s < OUTER_SLOTS; s++) {
					const art = currentArtworks[s % currentArtworks.length];
					mountSlot(art, 'outer', s * STEP);
				}

				for (let k = 0; k < INNER_SLOTS; k++) {
					const art = currentArtworks[(k + innerOffset) % currentArtworks.length];
					mountSlot(art, 'inner', ((k + 0.5) * Math.PI * 2) / INNER_SLOTS);
				}

				// Camera pose system
				const isPortraitSmall = () => smallMq.matches && window.innerHeight > window.innerWidth;
				const getWalkOffset = () => (isPortraitSmall() ? 0.14 + 0.52 * STEP : 0.14);

				const getWalkPose = (th: number): CameraPose => {
					if (isPortraitSmall()) {
						return { th, r: R - 2.3, yaw: -0.14, y: 1.94, pitch: -0.04 };
					}
					return { th, r: R - 2.4, yaw: -0.3, y: 1.92, pitch: -0.12 };
				};

				const getFocusPose = (slot: SlotMeta, currentTh: number): CameraPose => {
					// Pick the equivalent angle closest to currentTh so camera glides the short way
					const twoPi = Math.PI * 2;
					let targetTh = slot.angle;
					while (targetTh - currentTh > Math.PI) targetTh -= twoPi;
					while (targetTh - currentTh < -Math.PI) targetTh += twoPi;

					const portrait = isPortraitSmall();
					const w = container.clientWidth || window.innerWidth;
					const h = Math.max(1, container.clientHeight || window.innerHeight);
					const aspect = w / h;

					let dist: number;
					if (portrait) {
						const vRad = (camera.fov * Math.PI) / 180;
						const halfTanV = Math.tan(vRad / 2);
						const halfTanH = halfTanV * aspect;
						const distForW = slot.pw / 2 / (halfTanH * 0.84);
						const distForH = slot.ph / 2 / (halfTanV * 0.56);
						dist = Math.min(5.2, Math.max(2.6, distForW, distForH));
					} else {
						const widthPad = Math.max(0, (slot.pw - 1.55) * 0.85);
						dist = Math.min(5.2, 3.95 + widthPad);
					}

					if (slot.wall === 'outer') {
						return {
							th: targetTh,
							r: R - dist,
							yaw: Math.PI / 2,
							y: portrait ? PY - 0.24 : PY - 0.34,
							pitch: portrait ? -0.02 : 0
						};
					}
					return {
						th: targetTh,
						r: RIN + dist,
						yaw: -Math.PI / 2,
						y: portrait ? PY - 0.24 : PY - 0.34,
						pitch: portrait ? -0.02 : 0
					};
				};

				// Starting angle & return-from-detail state
				const returningTransition =
					artworkTransition.active?.direction === 'to-hall' ? artworkTransition.active : null;
				const returnArtId = returningTransition?.artworkId ?? galleryView.lastArtworkId;

				let matchingReturnSlot: SlotMeta | null = null;
				if (returnArtId) {
					matchingReturnSlot =
						slots.find((s) => s.wall === 'outer' && s.artwork.id === returnArtId) ?? null;
				}

				const startSlotAngle = matchingReturnSlot ? matchingReturnSlot.angle : 0;
				let targetTh = startSlotAngle + getWalkOffset();
				let pose: CameraPose =
					returningTransition && matchingReturnSlot
						? getFocusPose(matchingReturnSlot, matchingReturnSlot.angle)
						: getWalkPose(targetTh);

				// Entrance animation state
				let introActive = false;
				let introStart = 0;
				const introDuration = 1.3;
				let introFrom: CameraPose = { ...pose, th: pose.th + 0.16, r: pose.r - 0.35 };
				let introTo: CameraPose = { ...pose };

				// Focus glide state
				let focusedSlot: SlotMeta | null =
					returningTransition && matchingReturnSlot ? matchingReturnSlot : null;
				if (focusedSlot) {
					focusedArtwork = focusedSlot.artwork;
				}
				let glideActive = false;
				let glideStart = 0;
				const glideDuration = 0.95;
				let glideFrom: CameraPose = { ...pose };
				let glideTo: CameraPose = { ...pose };

				const applyPoseToCamera = (p: CameraPose) => {
					const cx = p.r * Math.cos(p.th);
					const cz = p.r * Math.sin(p.th);
					camera.position.set(cx, p.y, cz);

					const tx = Math.sin(p.th);
					const tz = -Math.cos(p.th);
					const nx = Math.cos(p.th);
					const nz = Math.sin(p.th);

					const dx = Math.cos(p.yaw) * tx + Math.sin(p.yaw) * nx;
					const dz = Math.cos(p.yaw) * tz + Math.sin(p.yaw) * nz;
					camera.lookAt(cx + dx, p.y + p.pitch, cz + dz);
				};

				const projectSlotRect = (slot: SlotMeta): FlyerRect | null => {
					const rect = renderer.domElement.getBoundingClientRect();
					if (rect.width <= 0 || rect.height <= 0) return null;

					slot.mesh.updateWorldMatrix(true, false);
					camera.updateMatrixWorld(true);

					const hw = slot.pw / 2;
					const hh = slot.ph / 2;
					const corners = [
						new THREE.Vector3(-hw, -hh, 0),
						new THREE.Vector3(hw, -hh, 0),
						new THREE.Vector3(-hw, hh, 0),
						new THREE.Vector3(hw, hh, 0)
					];

					let minX = Infinity;
					let maxX = -Infinity;
					let minY = Infinity;
					let maxY = -Infinity;

					for (const corner of corners) {
						corner.applyMatrix4(slot.mesh.matrixWorld).project(camera);
						const sx = rect.left + ((corner.x + 1) / 2) * rect.width;
						const sy = rect.top + ((1 - corner.y) / 2) * rect.height;
						if (sx < minX) minX = sx;
						if (sx > maxX) maxX = sx;
						if (sy < minY) minY = sy;
						if (sy > maxY) maxY = sy;
					}

					const width = maxX - minX;
					const height = maxY - minY;
					if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 4 || height <= 4) {
						return null;
					}

					return { left: minX, top: minY, width, height };
				};

				const openSlot = (slot: SlotMeta) => {
					cursorPillVisible = false;
					const projected = projectSlotRect(slot);
					openArtworkDetail(slot.artwork, projected);
				};

				const startEntrance = () => {
					if (entranceStarted || disposed) return;
					entranceStarted = true;
					clearTimeout(loaderDelayTimer);
					showLoader = false;
					sceneReady = true;

					// Pre-render one full textured frame before revealing the veil
					if (returningTransition) {
						applyPoseToCamera(pose);
						renderer.render(scene, camera);
						veilHidden = true;
						onReady?.();
						return;
					}

					if (reducedMq.matches) {
						applyPoseToCamera(pose);
						renderer.render(scene, camera);
						veilHidden = true;
						onReady?.();
						return;
					}

					introTo = getWalkPose(targetTh);
					introFrom = { ...introTo, th: introTo.th + 0.16, r: introTo.r - 0.35 };
					pose = { ...introFrom };
					introActive = true;
					introStart = performance.now();
					applyPoseToCamera(pose);
					renderer.render(scene, camera);

					requestAnimationFrame(() => {
						if (disposed) return;
						veilHidden = true;
						onReady?.();
					});
				};

				// Failsafe entrance timer in case an image is very slow
				const failsafeTimer = setTimeout(() => {
					startEntrance();
				}, 6000);

				const startGlideTo = (nextPose: CameraPose) => {
					introActive = false;
					if (reducedMq.matches) {
						pose = { ...nextPose };
						targetTh = nextPose.th;
						glideActive = false;
						applyPoseToCamera(pose);
						return;
					}
					glideFrom = { ...pose };
					glideTo = { ...nextPose };
					glideStart = performance.now();
					glideActive = true;
				};

				const focusSlot = (slot: SlotMeta) => {
					focusedSlot = slot;
					focusedArtwork = slot.artwork;
					cursorPillVisible = false;
					const targetPose = getFocusPose(slot, pose.th);
					startGlideTo(targetPose);
				};

				const stepBack = () => {
					if (!focusedSlot) return;
					const currentTh = pose.th;
					focusedSlot = null;
					focusedArtwork = null;
					cursorPillVisible = false;
					targetTh = currentTh + getWalkOffset();
					startGlideTo(getWalkPose(targetTh));
				};

				const stepHall = (dir: 1 | -1) => {
					if (focusedSlot) {
						stepBack();
						return;
					}
					introActive = false;
					const D = getWalkOffset();
					targetTh = (Math.round((targetTh - D) / STEP) - dir) * STEP + D;
				};

				stepHallFn = stepHall;
				stepBackFn = stepBack;
				openFocusedFn = () => {
					if (focusedSlot) {
						openSlot(focusedSlot);
					}
				};

				// Raycaster
				const raycaster = new THREE.Raycaster();
				const pointerNdc = new THREE.Vector2();

				const hitTestSlot = (clientX: number, clientY: number): SlotMeta | null => {
					const rect = renderer.domElement.getBoundingClientRect();
					if (rect.width <= 0 || rect.height <= 0) return null;
					pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
					pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
					raycaster.setFromCamera(pointerNdc, camera);
					const hits = raycaster.intersectObjects(raycastTargets, false);
					if (hits.length === 0) return null;
					return (hits[0].object.userData.slot as SlotMeta) ?? null;
				};

				// Input handling (wheel + pointer drag + tap/click)
				const dom = renderer.domElement;
				let ptrDown = false;
				let ptrMoved = false;
				let ptrStartX = 0;
				let ptrStartY = 0;
				let ptrStartTh = 0;
				let activePtrId: number | null = null;

				const handleWheel = (e: WheelEvent) => {
					e.preventDefault();
					if (focusedSlot) {
						stepBack();
						return;
					}
					introActive = false;
					const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
					targetTh -= delta * 0.0016;
				};

				const handlePointerDown = (e: PointerEvent) => {
					if (!e.isPrimary) return;
					if (e.pointerType === 'mouse' && e.button !== 0) return;
					ptrDown = true;
					ptrMoved = false;
					activePtrId = e.pointerId;
					ptrStartX = e.clientX;
					ptrStartY = e.clientY;
					ptrStartTh = targetTh;
					dom.setPointerCapture(e.pointerId);
				};

				const handlePointerMove = (e: PointerEvent) => {
					if (ptrDown && e.pointerId === activePtrId) {
						const dx = e.clientX - ptrStartX;
						const dy = e.clientY - ptrStartY;
						if (!ptrMoved && Math.hypot(dx, dy) > 6) {
							ptrMoved = true;
							isDragging = true;
							cursorPillVisible = false;
							if (focusedSlot) {
								stepBack();
								ptrStartTh = targetTh;
								ptrStartX = e.clientX;
								ptrStartY = e.clientY;
								return;
							}
							introActive = false;
						}
						if (ptrMoved) {
							const sens = smallMq.matches ? 0.0042 : 0.0022;
							const primaryDelta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
							targetTh = ptrStartTh + primaryDelta * sens;
						}
						return;
					}

					// Desktop hover cursor + floating OPEN pill
					if (e.pointerType === 'mouse') {
						const hit = hitTestSlot(e.clientX, e.clientY);
						isHoveringPrint = hit !== null;
						if (focusedSlot && hit === focusedSlot) {
							cursorPillVisible = true;
							cursorPillX = e.clientX;
							cursorPillY = e.clientY;
						} else {
							cursorPillVisible = false;
						}
					}
				};

				const handlePointerUp = (e: PointerEvent) => {
					if (!ptrDown || e.pointerId !== activePtrId) return;
					ptrDown = false;
					activePtrId = null;
					const wasDrag = ptrMoved;
					ptrMoved = false;
					isDragging = false;

					if (wasDrag) return;

					const hit = hitTestSlot(e.clientX, e.clientY);
					if (hit) {
						if (focusedSlot && hit === focusedSlot) {
							openSlot(hit);
						} else {
							focusSlot(hit);
						}
					} else if (focusedSlot) {
						stepBack();
					}
				};

				const handlePointerLeave = () => {
					isHoveringPrint = false;
					cursorPillVisible = false;
				};

				const handleKeydown = (e: KeyboardEvent) => {
					const target = e.target as HTMLElement | null;
					if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

					if (e.key === 'Escape' && focusedSlot) {
						e.preventDefault();
						stepBack();
					} else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
						e.preventDefault();
						stepHall(1);
					} else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
						e.preventDefault();
						stepHall(-1);
					} else if (e.key === 'Enter' && focusedSlot) {
						e.preventDefault();
						openSlot(focusedSlot);
					}
				};

				const handleResize = () => {
					if (disposed || !container) return;
					isSmallScreen = smallMq.matches;
					const w = container.clientWidth || window.innerWidth;
					const h = container.clientHeight || window.innerHeight;
					camera.aspect = w / Math.max(1, h);
					camera.fov = getFov(w, h);
					camera.updateProjectionMatrix();
					renderer.setSize(w, h);
					if (focusedSlot && !glideActive) {
						pose = getFocusPose(focusedSlot, pose.th);
						applyPoseToCamera(pose);
					}
				};

				dom.addEventListener('wheel', handleWheel, { passive: false });
				dom.addEventListener('pointerdown', handlePointerDown);
				dom.addEventListener('pointermove', handlePointerMove);
				dom.addEventListener('pointerup', handlePointerUp);
				dom.addEventListener('pointercancel', handlePointerUp);
				dom.addEventListener('pointerleave', handlePointerLeave);
				window.addEventListener('keydown', handleKeydown);
				window.addEventListener('resize', handleResize);
				smallMq.addEventListener('change', handleResize);

				// Render loop
				let rafId = 0;
				let prevTime = performance.now();

				const renderFrame = (now: number) => {
					if (disposed) return;
					rafId = requestAnimationFrame(renderFrame);

					const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
					prevTime = now;

					if (introActive) {
						const t = Math.min(1, (now - introStart) / (introDuration * 1000));
						const ease = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
						pose.th = introFrom.th + (introTo.th - introFrom.th) * ease;
						pose.r = introFrom.r + (introTo.r - introFrom.r) * ease;
						pose.yaw = introFrom.yaw + (introTo.yaw - introFrom.yaw) * ease;
						pose.y = introFrom.y + (introTo.y - introFrom.y) * ease;
						pose.pitch = introFrom.pitch + (introTo.pitch - introFrom.pitch) * ease;
						if (t >= 1) introActive = false;
					} else if (glideActive) {
						const t = Math.min(1, (now - glideStart) / (glideDuration * 1000));
						const eTh = 1 - Math.pow(1 - t, 4); // quartic ease-out
						const eYaw = 1 - Math.pow(1 - t, 2); // quadratic ease-out (turn lags travel)
						const eOther = 1 - Math.pow(1 - t, 3); // cubic ease-out

						pose.th = glideFrom.th + (glideTo.th - glideFrom.th) * eTh;
						pose.yaw = glideFrom.yaw + (glideTo.yaw - glideFrom.yaw) * eYaw;
						pose.r = glideFrom.r + (glideTo.r - glideFrom.r) * eOther;
						pose.y = glideFrom.y + (glideTo.y - glideFrom.y) * eOther;
						pose.pitch = glideFrom.pitch + (glideTo.pitch - glideFrom.pitch) * eOther;

						if (t >= 1) {
							glideActive = false;
							if (!focusedSlot) {
								targetTh = pose.th;
							}
						}
					} else if (!focusedSlot) {
						const walkBase = getWalkPose(targetTh);
						if (reducedMq.matches) {
							pose = walkBase;
						} else {
							const alpha = 1 - Math.exp(-dt / 0.36);
							pose.th += (targetTh - pose.th) * alpha;
							pose.r += (walkBase.r - pose.r) * alpha;
							pose.yaw += (walkBase.yaw - pose.yaw) * alpha;
							pose.y += (walkBase.y - pose.y) * alpha;
							pose.pitch += (walkBase.pitch - pose.pitch) * alpha;
						}
					}

					applyPoseToCamera(pose);
					renderer.render(scene, camera);
				};

				applyPoseToCamera(pose);
				scene.updateMatrixWorld(true);
				camera.updateMatrixWorld(true);
				renderer.render(scene, camera);

				let returnFailsafeTimer: ReturnType<typeof setTimeout> | null = null;
				if (returningTransition && matchingReturnSlot) {
					entranceStarted = true;
					clearTimeout(loaderDelayTimer);
					showLoader = false;
					sceneReady = true;
					veilHidden = true;
					onReady?.();

					const finishReturnLand = () => {
						if (returnLandingDone || disposed || !matchingReturnSlot) return;
						returnLandingDone = true;
						if (returnFailsafeTimer) {
							clearTimeout(returnFailsafeTimer);
							returnFailsafeTimer = null;
						}
						applyPoseToCamera(pose);
						scene.updateMatrixWorld(true);
						camera.updateMatrixWorld(true);
						renderer.render(scene, camera);
						const landRect = projectSlotRect(matchingReturnSlot);
						if (landRect) {
							requestAnimationFrame(() => {
								if (!disposed) {
									artworkTransition.landAt(landRect);
								}
							});
						} else {
							artworkTransition.completeFlight();
						}
					};

					triggerReturnLandingFn = () => {
						if (matchingReturnSlot && loadedArtIds.has(matchingReturnSlot.artwork.id)) {
							finishReturnLand();
						}
					};

					if (loadedArtIds.has(matchingReturnSlot.artwork.id)) {
						finishReturnLand();
					} else {
						returnFailsafeTimer = setTimeout(finishReturnLand, 450);
					}
				} else {
					maybeStartEntrance();
				}
				rafId = requestAnimationFrame(renderFrame);

				cleanupScene = () => {
					clearTimeout(loaderDelayTimer);
					clearTimeout(failsafeTimer);
					if (returnFailsafeTimer) clearTimeout(returnFailsafeTimer);
					cancelAnimationFrame(rafId);
					dom.removeEventListener('wheel', handleWheel);
					dom.removeEventListener('pointerdown', handlePointerDown);
					dom.removeEventListener('pointermove', handlePointerMove);
					dom.removeEventListener('pointerup', handlePointerUp);
					dom.removeEventListener('pointercancel', handlePointerUp);
					dom.removeEventListener('pointerleave', handlePointerLeave);
					window.removeEventListener('keydown', handleKeydown);
					window.removeEventListener('resize', handleResize);
					smallMq.removeEventListener('change', handleResize);

					for (const res of disposables) {
						res.dispose();
					}
					renderer.dispose();
					if (dom.parentElement === container) {
						container.removeChild(dom);
					}
					stepHallFn = null;
					stepBackFn = null;
					openFocusedFn = null;
					rebuildLabelsFn = null;
				};
			} catch {
				onSwitchToGrid();
			}
		})();

		return () => {
			disposed = true;
			cleanupScene?.();
		};
	});
</script>

<div
	class={[
		'hall-stage',
		isDragging && 'hall-stage--grabbing',
		!isDragging && isHoveringPrint && 'hall-stage--pointer'
	]}
>
	<div class="hall-canvas" bind:this={mountEl}></div>
	<div class={['hall-veil', veilHidden && 'hall-veil--hidden']} aria-hidden={veilHidden}>
		{#if showLoader && !veilHidden}
			<div class="hall-loader">
				<div class="hall-loader__bar">
					<div
						class="hall-loader__fill"
						style:width="{totalTextures > 0 ? Math.max(8, Math.round((loadedTextures / totalTextures) * 100)) : 20}%"
					></div>
				</div>
			</div>
		{/if}
	</div>

	<!-- Glassmorphism HUD Overlay -->
	<div class={['hall-hud', sceneReady && 'hall-hud--ready']}>
		<!-- Bottom-Left above Arrows on Mobile, Bottom-Right above Toggle on Desktop -->
		<div class={['hall-hud-hint', focusedArtwork && 'hall-hud-hint--focused']} aria-live="polite">
			{#if focusedArtwork}
				<span>{i18n.t.gallery.hallHintFocus1}</span>
				<span>{i18n.t.gallery.hallHintFocus2}</span>
			{:else}
				<span>{i18n.t.gallery.hallHintWalk1}</span>
				<span>{i18n.t.gallery.hallHintWalk2}</span>
			{/if}
		</div>
		<!-- Left / Right Corridor Navigation Arrows -->
		<div class="hall-arrows" role="group" aria-label="Walk gallery hall">
			<button
				type="button"
				class="glass-circle"
				aria-label="Previous wall section"
				onclick={() => stepHallFn?.(-1)}
			>
				<ArrowLeft size={18} weight="bold" />
			</button>
			<button
				type="button"
				class="glass-circle"
				aria-label="Next wall section"
				onclick={() => stepHallFn?.(1)}
			>
				<ArrowRight size={18} weight="bold" />
			</button>
		</div>

		<!-- Focused Artwork Quick Action Bar (especially helpful on mobile & touch) -->
		{#if focusedArtwork}
			<div class="focus-bar">
				<span class={['focus-bar__title', isUntitledArtwork(focusedArtwork) && 'focus-bar__title--untitled']}>
					{focusedTitle}
				</span>
				<div class="focus-bar__actions">
					<button
						type="button"
						class="focus-btn focus-btn--primary"
						onclick={() => {
							if (openFocusedFn) {
								openFocusedFn();
							} else if (focusedArtwork) {
								openArtworkDetail(focusedArtwork);
							}
						}}
					>
						<span>{i18n.t.gallery.viewArtwork}</span>
						<ArrowUpRight size={15} weight="bold" />
					</button>
					<button type="button" class="focus-btn focus-btn--glass" onclick={() => stepBackFn?.()}>
						{i18n.t.gallery.stepBack}
					</button>
				</div>
			</div>
		{/if}

		<!-- Bottom Left Studio Caption (Desktop) -->
		<div class="hall-caption">
			<span class="hall-caption__kicker">{i18n.t.gallery.hallKicker}</span>
			<div class="hall-caption__row">
				<h1>{studioConfig.name}</h1>
				<span class="hall-caption__count">{artworks.length} {i18n.t.gallery.artworksCount}</span>
			</div>
		</div>

		<!-- Bottom Right View Toggle -->
		<div class="hall-controls-right">
			<div class="view-toggle" role="group" aria-label="Gallery view mode">
				<button
					type="button"
					class="view-toggle__btn view-toggle__btn--active"
					aria-pressed="true"
				>
					<Cube size={14} weight="bold" />
					<span>{i18n.t.gallery.viewHall}</span>
				</button>
				<button
					type="button"
					class="view-toggle__btn"
					aria-pressed="false"
					onclick={onSwitchToGrid}
				>
					<SquaresFour size={14} weight="bold" />
					<span>{i18n.t.gallery.viewGrid}</span>
				</button>
			</div>
		</div>
	</div>

	<!-- Desktop cursor-following pill when hovering focused painting -->
	{#if !isSmallScreen && focusedArtwork}
		<div
			class={['cursor-pill', cursorPillVisible && 'cursor-pill--visible']}
			style:left="{cursorPillX}px"
			style:top="{cursorPillY}px"
			aria-hidden="true"
		>
			<span>{i18n.t.gallery.viewArtwork}</span>
			<ArrowUpRight size={13} weight="bold" />
		</div>
	{/if}
</div>

<style>
	.hall-stage {
		position: fixed;
		inset: 0;
		z-index: 10;
		background-color: #1a1a1a;
		overflow: hidden;
		touch-action: none;
		cursor: grab;
		user-select: none;
		-webkit-user-select: none;
	}

	.hall-stage--grabbing {
		cursor: grabbing;
	}

	.hall-stage--pointer {
		cursor: pointer;
	}

	.hall-canvas {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	.hall-canvas :global(canvas) {
		display: block;
		width: 100%;
		height: 100%;
	}

	.hall-veil {
		position: absolute;
		inset: 0;
		z-index: 15;
		background-color: #1a1a1a;
		display: flex;
		align-items: center;
		justify-content: center;
		opacity: 1;
		pointer-events: none;
		transition: opacity 720ms ease-out;
	}

	.hall-veil--hidden {
		opacity: 0;
	}

	.hall-loader {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		width: 140px;
		animation: loaderFadeIn 220ms ease-out both;
	}

	.hall-loader__bar {
		width: 100%;
		height: 3px;
		border-radius: var(--radius-pill);
		background-color: rgba(255, 255, 255, 0.12);
		overflow: hidden;
	}

	.hall-loader__fill {
		height: 100%;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary);
		transition: width 180ms var(--ease-out);
	}

	@keyframes loaderFadeIn {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	.hall-hud {
		position: absolute;
		inset: 0;
		z-index: 20;
		pointer-events: none;
		opacity: 0;
		transition: opacity 500ms var(--ease-out) 150ms;
	}

	.hall-hud--ready {
		opacity: 1;
	}

	/* Glassmorphism Arrows */
	.hall-arrows {
		position: absolute;
		left: 1rem;
		bottom: calc(64px + env(safe-area-inset-bottom) + 0.9rem);
		display: flex;
		flex-direction: row;
		gap: 0.55rem;
		pointer-events: auto;
	}

	@media (min-width: 768px) {
		.hall-arrows {
			left: 1.75rem;
			top: 50%;
			bottom: auto;
			transform: translateY(-50%);
			flex-direction: column;
			gap: 0.65rem;
		}
	}

	.glass-circle {
		width: 44px;
		height: 44px;
		border-radius: var(--radius-pill);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--text-primary);
		background: rgba(28, 28, 28, 0.52);
		backdrop-filter: blur(18px) saturate(160%);
		-webkit-backdrop-filter: blur(18px) saturate(160%);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow:
			0 8px 24px rgba(0, 0, 0, 0.35),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--color-primary);
			border-color: var(--color-primary);
			color: var(--color-primary-ink);
			transform: translateY(-1px);
		}

		&:active {
			transform: scale(0.96);
		}
	}

	/* Focused Artwork Glass Action Bar */
	.focus-bar {
		position: absolute;
		left: 50%;
		bottom: calc(64px + env(safe-area-inset-bottom) + 4.5rem);
		transform: translateX(-50%);
		pointer-events: auto;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.55rem;
		max-width: calc(100vw - 2rem);
		padding: 0.7rem 0.9rem;
		border-radius: var(--radius-lg);
		background: rgba(24, 24, 24, 0.64);
		backdrop-filter: blur(22px) saturate(160%);
		-webkit-backdrop-filter: blur(22px) saturate(160%);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow:
			0 14px 36px rgba(0, 0, 0, 0.45),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
		animation: focusBarIn 260ms var(--ease-out) both;
	}

	@media (min-width: 768px) {
		.focus-bar {
			bottom: 1.75rem;
			flex-direction: row;
			gap: 0.85rem;
			padding: 0.5rem 0.6rem 0.5rem 1.05rem;
			border-radius: var(--radius-pill);
		}
	}

	@keyframes focusBarIn {
		from {
			opacity: 0;
			transform: translate(-50%, 10px);
		}
		to {
			opacity: 1;
			transform: translate(-50%, 0);
		}
	}

	.focus-bar__title {
		font-family: var(--font-display);
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		max-width: 240px;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.focus-bar__title--untitled {
		font-style: italic;
		color: var(--text-secondary);
	}

	.focus-bar__actions {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.focus-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		height: 36px;
		padding: 0 0.95rem;
		border-radius: var(--radius-pill);
		font-size: var(--text-xs);
		font-weight: 600;
		white-space: nowrap;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);
	}

	.focus-btn--primary {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);

		&:hover {
			background-color: var(--color-primary-hover);
		}
	}

	.focus-btn--glass {
		background-color: rgba(255, 255, 255, 0.08);
		border: 1px solid rgba(255, 255, 255, 0.14);
		color: var(--text-primary);

		&:hover {
			background-color: rgba(255, 255, 255, 0.15);
		}
	}

	/* Bottom-Left Studio Caption (Desktop) */
	.hall-caption {
		display: none;
		position: absolute;
		left: 1.75rem;
		bottom: 1.75rem;
		flex-direction: column;
		gap: 0.2rem;
		pointer-events: none;
	}

	@media (min-width: 768px) {
		.hall-caption {
			display: flex;
		}
	}

	.hall-caption__kicker {
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--color-primary);
	}

	:global(:lang(my)) .hall-caption__kicker {
		letter-spacing: 0;
		text-transform: none;
	}

	.hall-caption__row {
		display: flex;
		align-items: baseline;
		gap: 0.75rem;
	}

	.hall-caption h1 {
		font-family: var(--font-display);
		font-size: clamp(1.5rem, 2.5vw, 2.1rem);
		font-weight: 700;
		letter-spacing: -0.025em;
		line-height: 1.05;
		color: var(--text-primary);
		text-shadow: 0 4px 20px rgba(0, 0, 0, 0.55);
	}

	.hall-caption__count {
		font-size: var(--text-xs);
		color: var(--text-secondary);
		padding: 0.18rem 0.6rem;
		border-radius: var(--radius-pill);
		background: rgba(28, 28, 28, 0.52);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border: 1px solid rgba(255, 255, 255, 0.12);
	}

	/* Bottom-Right Hint & Glass Toggle */
	.hall-controls-right {
		position: absolute;
		right: 1rem;
		bottom: calc(64px + env(safe-area-inset-bottom) + 0.9rem);
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.65rem;
		pointer-events: none;
	}

	@media (min-width: 768px) {
		.hall-controls-right {
			right: 1.75rem;
			bottom: 1.75rem;
		}
	}

	.hall-hud-hint {
		position: absolute;
		left: 1rem;
		bottom: calc(64px + env(safe-area-inset-bottom) + 4.15rem);
		z-index: 21;
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		text-align: left;
		font-size: 10px;
		line-height: 1.45;
		letter-spacing: 0.02em;
		color: rgba(245, 245, 245, 0.72);
		text-shadow: 0 2px 10px rgba(0, 0, 0, 0.7);
		pointer-events: none;
	}

	.hall-hud-hint--focused {
		opacity: 0;
	}

	@media (min-width: 768px) {
		.hall-hud-hint {
			left: auto;
			right: 1.75rem;
			bottom: 5.1rem;
			align-items: flex-end;
			text-align: right;
			font-size: 11px;
			line-height: 1.5;
			letter-spacing: 0.04em;
			color: rgba(245, 245, 245, 0.68);
		}

		.hall-hud-hint--focused {
			opacity: 1;
		}
	}

	:global(:lang(my)) .hall-hud-hint {
		letter-spacing: 0;
	}

	.view-toggle {
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		gap: 3px;
		padding: 4px;
		border-radius: var(--radius-pill);
		background: rgba(24, 24, 24, 0.58);
		backdrop-filter: blur(20px) saturate(160%);
		-webkit-backdrop-filter: blur(20px) saturate(160%);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow:
			0 10px 28px rgba(0, 0, 0, 0.38),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
	}

	.view-toggle__btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		height: 36px;
		padding: 0 0.85rem;
		border-radius: var(--radius-pill);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-secondary);
		white-space: nowrap;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
		}
	}

	.view-toggle__btn--active {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);

		&:hover {
			color: var(--color-primary-ink);
		}
	}

	/* Floating Cursor Pill on Desktop Hover over Focused Painting */
	.cursor-pill {
		position: fixed;
		z-index: 35;
		transform: translate(-50%, -50%) scale(0.92);
		pointer-events: none;
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.45rem 0.9rem;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary);
		color: var(--color-primary-ink);
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
		opacity: 0;
		transition:
			opacity 140ms var(--ease-out),
			transform 140ms var(--ease-out);
	}

	.cursor-pill--visible {
		opacity: 1;
		transform: translate(-50%, -50%) scale(1);
	}

	@media (prefers-reduced-motion: reduce) {
		.hall-veil,
		.hall-hud,
		.focus-bar,
		.cursor-pill {
			transition: none;
			animation: none;
		}
	}
</style>
