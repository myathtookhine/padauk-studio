<script lang="ts">
	import { untrack } from 'svelte';
	import { scale } from 'svelte/transition';
	import { cubicOut } from 'svelte/easing';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import ArrowRight from 'phosphor-svelte/lib/ArrowRight';
	import ArrowsClockwise from 'phosphor-svelte/lib/ArrowsClockwise';
	import ArrowsDownUp from 'phosphor-svelte/lib/ArrowsDownUp';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import Buildings from 'phosphor-svelte/lib/Buildings';
	import Info from 'phosphor-svelte/lib/Info';
	import MagnifyingGlassPlus from 'phosphor-svelte/lib/MagnifyingGlassPlus';
	import Palette from 'phosphor-svelte/lib/Palette';
	import Play from 'phosphor-svelte/lib/Play';
	import SquaresFour from 'phosphor-svelte/lib/SquaresFour';
	import X from 'phosphor-svelte/lib/X';
	import AudioToneVisualizer from '$components/AudioToneVisualizer.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { galleryView } from '$lib/stores/galleryView.svelte';
	import { studioLofi } from '$lib/stores/studioLofi.svelte';
	import { playDroidChirp, playUiClick } from '$lib/utils/sound';
	import { artworkTransition, type FlyerRect } from '$lib/stores/artworkTransition.svelte';
	import { isUntitledArtwork } from '$lib/utils/artwork';
	import { hasStoredImageDimensions } from '$lib/studio3d/sizing';
	import { projectPaintingToRect } from '$lib/studio3d/projection';
	import { createFullResTextureManager, loadArtworkTexture } from '$lib/studio3d/textureLoader';
	import { isInteractiveTarget } from '$lib/studio3d/a11y';
	import {
		createCanvasWeaveBumpTexture,
		createPaintingAoOverlayTexture,
		createPaintingRoughnessTexture,
		createShadowTexture,
		createSpotlightTexture
	} from '$lib/hall3d/textures';
	import { drawHallLabelCanvas } from '$lib/hall3d/labels';
	import { buildHallRoom } from '$lib/hall3d/room';
	import { createHallLighting } from '$lib/hall3d/lighting';
	import { createPadaukDroid } from '$lib/studio3d/droid';
	import { createHallPath } from '$lib/hall3d/path';
	import {
		applyHallPoseToCamera,
		getHallFocusPose,
		getHallWalkPose
	} from '$lib/hall3d/camera';
	import { mountHallSlot } from '$lib/hall3d/slots';
	import type { HallCameraPose, HallSlotMeta } from '$lib/hall3d/types';
	import type { Artwork, Locale } from '$types/studio';
	import type * as ThreeTypes from 'three';

	interface Props {
		artworks: Artwork[];
		onSwitchToStudio?: () => void;
		onSwitchToGrid: () => void;
		onFallbackToGrid?: () => void;
		onReady?: () => void;
	}

	let { artworks, onSwitchToStudio, onSwitchToGrid, onFallbackToGrid, onReady }: Props = $props();

	let mountEl = $state<HTMLDivElement | null>(null);
	let veilHidden = $state(artworkTransition.active?.direction === 'to-hall');
	let sceneReady = $state(artworkTransition.active?.direction === 'to-hall');
	let loadedTextures = $state(0);
	let totalTextures = $state(0);
	let showLoader = $state(false);
	let isDragging = $state(false);
	let isHoveringPrint = $state(false);
	let focusedArtwork = $state<Artwork | null>(null);
	let seatedOnBench = $state(false);
	let keyboardFocusedTitle = $state('');
	let cursorPillVisible = $state(false);
	let cursorPillX = $state(0);
	let cursorPillY = $state(0);
	let isSmallScreen = $state(false);
	let showWelcome = $state(false);
	let helpOpen = $state(false);

	function openTour() {
		helpOpen = true;
		galleryView.markHallTourShown();
	}

	function closeTour() {
		helpOpen = false;
	}

	// Split text into words with global char indices for the 99 Dissolve (fx-fade) animation
	function splitWordsForFade(text: string, startIndex = 0) {
		let idx = startIndex;
		return text.split(' ').map((word) => {
			const chars = Array.from(word).map((ch) => ({ ch, i: idx++ }));
			idx += 1;
			return chars;
		});
	}

	const welcomeLine1Words = splitWordsForFade('Warmly welcome to', 0);
	const welcomeLine2Words = splitWordsForFade('Padauk Studio', 12);

	// Hooks exposed from the WebGL effect so buttons/keys can drive the hall
	let stepBackFn: (() => void) | null = null;
	let stepFocusedFn: ((dir: -1 | 1) => void) | null = null;
	let openFocusedFn: (() => void) | null = null;
	let focusByIdFn: ((id: string) => void) | null = null;
	let turnBenchFn: (() => void) | null = null;
	let standUpBenchFn: (() => void) | null = null;
	let rebuildLabelsFn: ((locale: Locale) => void) | null = null;

	function getArtworkTitle(art: Artwork): string {
		return isUntitledArtwork(art) ? i18n.t.gallery.untitled : i18n.pick(art.title_en, art.title_my);
	}

	// Re-draw 3D canvas wall labels whenever user switches EN / MM
	$effect(() => {
		const loc = i18n.locale;
		if (loc === 'my' && browser && document.fonts?.load) {
			document.fonts.load('400 32px "Myanmar Sagar"').then(() => {
				rebuildLabelsFn?.(loc);
			});
		}
		rebuildLabelsFn?.(loc);
	});

	// Start paused when entering Hallway and fade out when leaving
	$effect(() => {
		studioLofi.enterStudio();
		return () => {
			studioLofi.leaveStudio();
		};
	});

	// One-time on-load welcome message in the center of the hallway (runs once, no loop, then opens guide)
	$effect(() => {
		if (!browser || !sceneReady) return;
		const alreadyShown = untrack(() => galleryView.welcomeShown);
		if (alreadyShown) return;

		galleryView.markWelcomeShown();
		showWelcome = true;

		const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		const hideAfterMs = reduced ? 3200 : 6800;
		const hideTimer = setTimeout(() => {
			showWelcome = false;
		}, hideAfterMs);

		return () => {
			clearTimeout(hideTimer);
		};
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

	$effect(() => {
		if (!browser || !mountEl || artworks.length === 0) return;

		const container = mountEl;
		const currentArtworks = [...artworks];
		let disposed = false;
		let cleanupScene: (() => void) | null = null;
		let partialRenderer: ThreeTypes.WebGLRenderer | null = null;
		let partialRafId = 0;
		let partialLoaderTimer: ReturnType<typeof setTimeout> | null = null;
		let partialFailsafeTimer: ReturnType<typeof setTimeout> | null = null;
		let partialReturnTimer: ReturnType<typeof setTimeout> | null = null;
		const disposables: Array<{ dispose: () => void }> = [];

		const disposePartial = () => {
			if (partialRafId) {
				cancelAnimationFrame(partialRafId);
				partialRafId = 0;
			}
			if (partialLoaderTimer) {
				clearTimeout(partialLoaderTimer);
				partialLoaderTimer = null;
			}
			if (partialFailsafeTimer) {
				clearTimeout(partialFailsafeTimer);
				partialFailsafeTimer = null;
			}
			if (partialReturnTimer) {
				clearTimeout(partialReturnTimer);
				partialReturnTimer = null;
			}
			for (const res of disposables) {
				res.dispose();
			}
			disposables.length = 0;
			if (partialRenderer) {
				partialRenderer.dispose();
				if (partialRenderer.domElement.parentElement === container) {
					container.removeChild(partialRenderer.domElement);
				}
				partialRenderer = null;
			}
		};

		(async () => {
			try {
				const THREE = await import('three');
				if (disposed || !container) return;

				const smallMq = window.matchMedia(
					'(max-width: 819px), ((orientation: portrait) and (max-width: 1100px)), ((orientation: landscape) and (max-height: 500px))'
				);
				const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
				isSmallScreen = smallMq.matches;

				const renderer = new THREE.WebGLRenderer({
					antialias: true,
					powerPreference: 'high-performance'
				});
				partialRenderer = renderer;

				renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
				renderer.outputColorSpace = THREE.SRGBColorSpace;
				renderer.toneMapping = THREE.ACESFilmicToneMapping;
				renderer.toneMappingExposure = 1.06;
				renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
				renderer.domElement.setAttribute('aria-hidden', 'true');
				container.appendChild(renderer.domElement);

				const scene = new THREE.Scene();
				scene.background = new THREE.Color('#1a1a1a');
				scene.fog = new THREE.Fog('#1a1a1a', 10, 46);

				const getFov = (w: number, h: number) => (w >= h ? 56 : 52);
				const initW = container.clientWidth || window.innerWidth;
				const initH = container.clientHeight || window.innerHeight;
				const camera = new THREE.PerspectiveCamera(getFov(initW, initH), initW / Math.max(1, initH), 0.05, 100);

				// Organic curved kidney-loop corridor — expands smoothly if gallery exceeds 36 artworks
				const OUTER_SLOTS = Math.max(36, Math.min(72, currentArtworks.length));
				const path = createHallPath(OUTER_SLOTS, 5.8);
				const INNER_SLOTS = Math.max(24, Math.round(OUTER_SLOTS * 0.72));
				const H = 6.2;
				const PY = 1.98;
				const STEP_U = 1 / OUTER_SLOTS;

				const track = <T extends { dispose: () => void }>(res: T): T => {
					disposables.push(res);
					return res;
				};

				const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
				// Hero-spaced slot positions along the curved path (wider breathing room in inward alcove)
				const outerUs = path.generateSlotUs(OUTER_SLOTS, 0);
				const innerUs = path.generateSlotUs(INNER_SLOTS, 0.5);

				// Build curved corridor architecture, track lights, and benches
				const { innerWall, trackRailY, benchTargets } = buildHallRoom(
					THREE,
					scene,
					{ path, H, PY, outerUs, innerUs, maxAniso },
					track
				);

				// Realistic museum lighting system (tracks overhead fixtures & focused painting)
				const hallLighting = createHallLighting(
					THREE,
					scene,
					{ path, PY, trackRailY, outerUs, innerUs },
					track
				);

				// Shared artwork materials & natural canvas surface textures
				const glowTex = track(createSpotlightTexture(THREE));
				const shadowTex = track(createShadowTexture(THREE));
				const canvasBumpTex = track(createCanvasWeaveBumpTexture(THREE, maxAniso));
				const canvasRoughTex = track(createPaintingRoughnessTexture(THREE, maxAniso));
				const paintingAoTex = track(createPaintingAoOverlayTexture(THREE));
				const glowMat = track(
					new THREE.MeshBasicMaterial({
						map: glowTex,
						transparent: true,
						opacity: 0.72,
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
				const frameMat = track(
					new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.52, metalness: 0.14 })
				);
				const frameTopCatchMat = track(
					new THREE.MeshStandardMaterial({ color: '#3b3732', roughness: 0.3, metalness: 0.28 })
				);
				const innerMatteMat = track(
					new THREE.MeshStandardMaterial({ color: '#0e0e10', roughness: 0.94, metalness: 0 })
				);
				const placeholderMat = track(
					new THREE.MeshStandardMaterial({ color: '#2a2825', roughness: 0.85, metalness: 0.02 })
				);
				const hitPadMat = track(
					new THREE.MeshBasicMaterial({
						transparent: true,
						opacity: 0,
						depthWrite: false
					})
				);

				// Unique artwork texture cache (loads each painting image only ONCE)
				const slots: HallSlotMeta[] = [];
				const raycastTargets: ThreeTypes.Mesh[] = [innerWall];
				const loadedImageDims = new Map<string, { w: number; h: number }>();
				let onArtworkResized: ((artworkId: string) => void) | null = null;

				let requestRender = () => {};
				const walkMaxDim = isSmallScreen ? 768 : 1024;
				const fullResManager = createFullResTextureManager(THREE, maxAniso, () => requestRender());

				const artMaterials = new Map<string, ThreeTypes.MeshStandardMaterial>();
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
				partialLoaderTimer = loaderDelayTimer;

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
					requestRender();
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

					const mat = track(
						new THREE.MeshStandardMaterial({
							color: '#2c2925',
							roughness: 0.82,
							metalness: 0.02,
							bumpMap: canvasBumpTex,
							bumpScale: 0.007,
							roughnessMap: canvasRoughTex,
							aoMap: paintingAoTex,
							aoMapIntensity: 0.54
						})
					);
					artMaterials.set(art.id, mat);

					loadArtworkTexture(THREE, coverUrl, { maxDimension: walkMaxDim, anisotropy: maxAniso })
						.then(({ texture: tex, naturalWidth, naturalHeight }) => {
							if (disposed) {
								tex.dispose();
								return;
							}
							track(tex);
							mat.map = tex;
							mat.color.set('#faf6ef');
							mat.needsUpdate = true;

							loadedImageDims.set(art.id, { w: naturalWidth, h: naturalHeight });
							const stored = art.images?.[0];
							const missingStored = !hasStoredImageDimensions(stored?.width, stored?.height);
							const trueRatio = naturalWidth / naturalHeight;
							let resizedAny = false;
							for (const s of slots) {
								if (s.artwork.id !== art.id) continue;
								const currentRatio = s.pw / Math.max(0.001, s.ph);
								if (missingStored || Math.abs(currentRatio - trueRatio) / trueRatio > 0.01) {
									s.resizeToDimensions(naturalWidth, naturalHeight);
									resizedAny = true;
								}
							}
							if (resizedAny) {
								onArtworkResized?.(art.id);
							}
							if (focusedSlot && focusedSlot.artwork.id === art.id) {
								fullResManager.upgrade(art.id, coverUrl, mat);
							}
							markTextureDone(art.id);
						})
						.catch(() => {
							markTextureDone(art.id);
						});
				}

				// Build unique label textures per artwork (reused across slots)
				const labelMaterialMap = new Map<string, ThreeTypes.MeshBasicMaterial>();
				for (const art of currentArtworks) {
					const canvas = document.createElement('canvas');
					canvas.width = 640;
					canvas.height = 268;
					drawHallLabelCanvas(canvas, art, i18n.locale);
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
						drawHallLabelCanvas(entry.canvas, entry.artwork, loc);
						entry.texture.needsUpdate = true;
					}
					requestRender();
				};

				// Re-draw labels once web fonts have finished loading
				if (document.fonts?.ready) {
					document.fonts.ready.then(() => {
						if (!disposed) rebuildLabelsFn?.(i18n.locale);
					});
				}

				const slotMaterials = {
					glowMat,
					shadowMat,
					frameMat,
					frameTopCatchMat,
					innerMatteMat,
					placeholderMat,
					hitPadMat
				};

				const mountSlot = (artwork: Artwork, wall: 'outer' | 'inner', u: number) =>
					mountHallSlot({
						THREE,
						scene,
						artwork,
						wall,
						u,
						path,
						PY,
						materials: slotMaterials,
						artMaterials,
						labelMaterialMap,
						loadedImageDims,
						slots,
						raycastTargets,
						track
					});

				// Populate Outer wall (36+ slots) and Inner wall (24+ slots)
				for (let s = 0; s < OUTER_SLOTS; s++) {
					const art = currentArtworks[s % currentArtworks.length];
					mountSlot(art, 'outer', outerUs[s]);
				}

				for (let k = 0; k < INNER_SLOTS; k++) {
					const art = currentArtworks[(k + innerOffset) % currentArtworks.length];
					mountSlot(art, 'inner', innerUs[k]);
				}

				// Camera pose system along the curved spline path (u = 0 starts on wide outer arc)
				const isPortraitSmall = () => smallMq.matches && window.innerHeight > window.innerWidth;
				const getWalkOffset = () => (isPortraitSmall() ? 0.022 + 0.52 * STEP_U : 0.022);
				const cameraGeom = { path, PY };

				const getWalkPose = (u: number): HallCameraPose =>
					getHallWalkPose(u, path, isPortraitSmall());

				const getFocusPose = (slot: HallSlotMeta, currentU: number): HallCameraPose =>
					getHallFocusPose(
						slot,
						currentU,
						cameraGeom,
						isPortraitSmall(),
						camera.fov,
						container.clientWidth || window.innerWidth,
						container.clientHeight || window.innerHeight
					);

				// Starting position (wide outer arc) & return-from-detail state
				const returningTransition =
					artworkTransition.active?.direction === 'to-hall' ? artworkTransition.active : null;
				const returnArtId = returningTransition?.artworkId ?? galleryView.lastArtworkId;

				let matchingReturnSlot: HallSlotMeta | null = null;
				if (returnArtId) {
					matchingReturnSlot =
						slots.find((s) => s.wall === 'outer' && s.artwork.id === returnArtId) ?? null;
				}

				const startSlotU = matchingReturnSlot ? matchingReturnSlot.u : outerUs[0] ?? 0;
				let targetU = startSlotU - getWalkOffset();

				// Padauk Studio Rolling Companion Droid patrolling the curved hallway floor (dark museum finish)
				// Click/tap the droid to toggle #3 Living S3 Ink Trail mode!
				const hallDroid = track(createPadaukDroid(THREE, { radius: 0.27, theme: 'hall' }));
				scene.add(hallDroid.group);

				// Pooled S3 Living Ink Trail on the dark concrete floor (fades away smoothly after ~8.5s)
				const S3_TRAIL_COLORS = [0xfab304, 0x29a8d8, 0xe04838, 0x34d36a];
				const TRAIL_POOL_SIZE = 96;
				const TRAIL_LIFETIME = 8.5;
				const trailSegGeo = track(new THREE.PlaneGeometry(0.11, 0.26));
				trailSegGeo.rotateX(-Math.PI / 2);
				const trailFleckGeo = track(new THREE.CircleGeometry(0.026, 8));
				trailFleckGeo.rotateX(-Math.PI / 2);

				interface TrailSegment {
					mesh: ThreeTypes.Mesh;
					fleck: ThreeTypes.Mesh;
					mat: ThreeTypes.MeshBasicMaterial;
					fleckMat: ThreeTypes.MeshBasicMaterial;
					age: number;
					active: boolean;
				}
				const trailPool: TrailSegment[] = [];
				for (let i = 0; i < TRAIL_POOL_SIZE; i++) {
					const mat = track(
						new THREE.MeshBasicMaterial({
							color: S3_TRAIL_COLORS[i % S3_TRAIL_COLORS.length],
							transparent: true,
							opacity: 0,
							depthWrite: false
						})
					);
					const mesh = new THREE.Mesh(trailSegGeo, mat);
					mesh.visible = false;
					scene.add(mesh);

					const fleckMat = track(
						new THREE.MeshBasicMaterial({
							color: S3_TRAIL_COLORS[(i + 1) % S3_TRAIL_COLORS.length],
							transparent: true,
							opacity: 0,
							depthWrite: false
						})
					);
					const fleck = new THREE.Mesh(trailFleckGeo, fleckMat);
					fleck.visible = false;
					scene.add(fleck);

					trailPool.push({ mesh, fleck, mat, fleckMat, age: 0, active: false });
				}
				let trailCursor = 0;
				let trailEmitAccum = 0;
				let trailColorIdx = 0;
				let droidTrailActive = false;

				const emitTrailSegment = (x: number, z: number, headingAngle: number) => {
					const seg = trailPool[trailCursor];
					trailCursor = (trailCursor + 1) % TRAIL_POOL_SIZE;
					// Cycle smoothly through S3's palette every few segments
					if (trailCursor % 7 === 0) {
						trailColorIdx = (trailColorIdx + 1) % S3_TRAIL_COLORS.length;
					}
					const col = S3_TRAIL_COLORS[trailColorIdx];
					seg.mat.color.setHex(col);
					seg.mat.opacity = 0.78;
					seg.mesh.position.set(x, 0.011, z);
					seg.mesh.rotation.y = headingAngle;
					seg.mesh.scale.set(1, 1, 1);
					seg.mesh.visible = true;

					// Occasional S3 ink fleck beside the ribbon
					const showFleck = trailCursor % 3 === 0;
					seg.fleck.visible = showFleck;
					if (showFleck) {
						const side = trailCursor % 2 === 0 ? 1 : -1;
						const perpX = Math.cos(headingAngle) * side * (0.12 + Math.random() * 0.14);
						const perpZ = -Math.sin(headingAngle) * side * (0.12 + Math.random() * 0.14);
						seg.fleckMat.color.setHex(S3_TRAIL_COLORS[(trailColorIdx + 2) % S3_TRAIL_COLORS.length]);
						seg.fleckMat.opacity = 0.72;
						seg.fleck.position.set(x + perpX, 0.012, z + perpZ);
					}
					seg.age = 0;
					seg.active = true;
				};

				let droidU = startSlotU + 0.028;
				let droidSpeed = 0.65;
				let droidPauseTimer = 0;
				let droidNextPauseAt = 6.5;
				let droidHeadLookOffset = 0;
				let droidHeadLookTarget = 0;
				let droidElapsed = 0;
				let droidLaneCenter = 1.12;
				let droidCurrentLateral = 1.12;
				let droidWeavePhase = Math.random() * Math.PI * 2;
				let droidWeaveAmp = 0.24;
				let droidDir: 1 | -1 = 1;

				const randomizeHallDroidPath = () => {
					// Pick a fresh random corridor lane (left or right of the center benches),
					// random organic weave phase/amplitude, and random S3 ink color
					const side = Math.random() < 0.5 ? 1 : -1;
					droidLaneCenter = side * (0.98 + Math.random() * 0.78);
					droidWeavePhase = Math.random() * Math.PI * 2;
					droidWeaveAmp = droidTrailActive
						? 0.25 + Math.random() * 0.32
						: 0.16 + Math.random() * 0.18;
					droidDir = Math.random() < 0.72 ? 1 : -1;
					trailColorIdx = Math.floor(Math.random() * S3_TRAIL_COLORS.length);
				};

				const placeHallDroid = (dt: number) => {
					droidElapsed += dt;

					// Age & fade active S3 ink trail segments
					for (const seg of trailPool) {
						if (!seg.active) continue;
						seg.age += dt;
						if (seg.age >= TRAIL_LIFETIME) {
							seg.active = false;
							seg.mesh.visible = false;
							seg.fleck.visible = false;
						} else {
							const t = seg.age / TRAIL_LIFETIME;
							const fade = (1 - t) * (1 - t);
							seg.mat.opacity = 0.78 * fade;
							seg.mesh.scale.set(0.55 + 0.45 * (1 - t), 1, 1);
							if (seg.fleck.visible) {
								seg.fleckMat.opacity = 0.72 * fade;
							}
						}
					}

					const targetCruise = droidTrailActive ? 1.05 : 0.68;
					if (!reducedMq.matches) {
						if (!droidTrailActive && droidPauseTimer > 0) {
							droidPauseTimer -= dt;
							droidSpeed += (0 - droidSpeed) * Math.min(1, dt * 5);
							if (Math.floor((droidElapsed - dt) * 1.2) !== Math.floor(droidElapsed * 1.2)) {
								droidHeadLookTarget = (Math.random() - 0.5) * 1.35;
							}
							if (droidPauseTimer <= 0) {
								droidHeadLookTarget = 0;
								droidNextPauseAt = droidElapsed + 6 + Math.random() * 5;
							}
						} else if (!droidTrailActive && droidElapsed > droidNextPauseAt) {
							droidPauseTimer = 1.6 + Math.random() * 1.1;
						} else {
							droidSpeed += (targetCruise - droidSpeed) * Math.min(1, dt * 3.5);
							const stepMeters = droidSpeed * dt;
							droidU += (droidDir * stepMeters) / Math.max(20, path.totalLength);
							if (droidTrailActive) {
								trailEmitAccum += stepMeters;
							}
						}
					}

					// Smoothly steer into the randomized lateral lane (no abrupt snapping between 2 spots!)
					const weaveFreq = droidTrailActive ? 14 : 9;
					const targetLateral = Math.max(
						-2.05,
						Math.min(2.05, droidLaneCenter + Math.sin(droidU * Math.PI * weaveFreq + droidWeavePhase) * droidWeaveAmp)
					);
					droidCurrentLateral += (targetLateral - droidCurrentLateral) * Math.min(1, dt * 3.2);
					const pt = path.pointAtOffset(droidU, droidCurrentLateral);
					const ahead = path.pointAtOffset(droidU + droidDir * 0.004, targetLateral);
					const headingAngle = Math.atan2(ahead.x - pt.x, ahead.z - pt.z);

					if (droidTrailActive && trailEmitAccum >= 0.14) {
						trailEmitAccum = 0;
						emitTrailSegment(pt.x, pt.z, headingAngle);
					}

					droidHeadLookOffset += (droidHeadLookTarget - droidHeadLookOffset) * Math.min(1, dt * 4.5);
					hallDroid.update({
						x: pt.x,
						z: pt.z,
						headingAngle,
						speed: reducedMq.matches ? 0 : droidSpeed,
						turnDelta: 0,
						headLookOffset: droidTrailActive ? Math.sin(droidElapsed * 3.2) * 0.35 : droidHeadLookOffset,
						elapsedSec: droidElapsed,
						dt
					});
				};
				placeHallDroid(0);
				let pose: HallCameraPose =
					returningTransition && matchingReturnSlot
						? getFocusPose(matchingReturnSlot, matchingReturnSlot.u)
						: getWalkPose(targetU);

				// Entrance animation state
				let introActive = false;
				let introStart = 0;
				const introDuration = 1.3;
				let introFrom: HallCameraPose = {
					...pose,
					u: pose.u - 0.025,
					offset: pose.offset - 0.35
				};
				let introTo: HallCameraPose = { ...pose };

				// Focus glide state
				let focusedSlot: HallSlotMeta | null =
					returningTransition && matchingReturnSlot ? matchingReturnSlot : null;
				if (focusedSlot) {
					focusedArtwork = focusedSlot.artwork;
				}
				let glideActive = false;
				let glideStart = 0;
				const glideDuration = 0.95;
				let glideFrom: HallCameraPose = { ...pose };
				let glideTo: HallCameraPose = { ...pose };

				const applyPoseToCamera = (p: HallCameraPose) => {
					applyHallPoseToCamera(camera, p, path);
					hallLighting.update(p.u, focusedSlot);
				};

				const projectSlotRect = (slot: HallSlotMeta): FlyerRect | null =>
					projectPaintingToRect(THREE, slot.mesh, slot.pw, slot.ph, camera, renderer.domElement);

				const openSlot = (slot: HallSlotMeta) => {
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

					introTo = getWalkPose(targetU);
					introFrom = { ...introTo, u: introTo.u - 0.025, offset: introTo.offset - 0.35 };
					pose = { ...introFrom };
					introActive = true;
					introStart = performance.now();
					applyPoseToCamera(pose);
					renderer.render(scene, camera);
					requestRender();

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
				partialFailsafeTimer = failsafeTimer;

				const startGlideTo = (nextPose: HallCameraPose) => {
					introActive = false;
					if (reducedMq.matches) {
						pose = { ...nextPose };
						targetU = nextPose.u;
						glideActive = false;
						applyPoseToCamera(pose);
						requestRender();
						return;
					}
					glideFrom = { ...pose };
					glideTo = { ...nextPose };
					glideStart = performance.now();
					glideActive = true;
					requestRender();
				};

				let activeBenchU: number | null = null;
				let benchFacingWall: 'outer' | 'inner' = 'outer';

				const getBenchPose = (benchU: number, wall: 'outer' | 'inner'): HallCameraPose => {
					const targetBenchU = pose.u + path.shortestDeltaU(pose.u, benchU);
					return {
						u: targetBenchU,
						offset: 0,
						yaw: wall === 'outer' ? Math.PI / 2 : -Math.PI / 2,
						y: 1.38,
						pitch: 0.14
					};
				};

				const sitOnBench = (benchU: number, wall: 'outer' | 'inner' = 'outer') => {
					focusedSlot = null;
					focusedArtwork = null;
					cursorPillVisible = false;
					fullResManager.release();
					activeBenchU = benchU;
					benchFacingWall = wall;
					seatedOnBench = true;
					startGlideTo(getBenchPose(benchU, wall));
				};

				const turnAroundOnBench = () => {
					if (activeBenchU === null) return;
					benchFacingWall = benchFacingWall === 'outer' ? 'inner' : 'outer';
					playUiClick();
					startGlideTo(getBenchPose(activeBenchU, benchFacingWall));
				};

				const standUpFromBench = () => {
					if (activeBenchU === null) return;
					const currentU = pose.u;
					activeBenchU = null;
					seatedOnBench = false;
					targetU = currentU - getWalkOffset();
					startGlideTo(getWalkPose(targetU));
				};

				const focusSlot = (slot: HallSlotMeta) => {
					activeBenchU = null;
					seatedOnBench = false;
					focusedSlot = slot;
					focusedArtwork = slot.artwork;
					cursorPillVisible = false;
					const targetPose = getFocusPose(slot, pose.u);
					startGlideTo(targetPose);

					const coverUrl = slot.artwork.images?.[0]?.url;
					const mat = artMaterials.get(slot.artwork.id);
					if (coverUrl && mat && mat !== placeholderMat) {
						fullResManager.upgrade(slot.artwork.id, coverUrl, mat);
					}
				};

				onArtworkResized = (artworkId: string) => {
					if (focusedSlot && focusedSlot.artwork.id === artworkId) {
						startGlideTo(getFocusPose(focusedSlot, pose.u));
					}
				};

				const stepBack = () => {
					if (!focusedSlot) return;
					const currentU = pose.u;
					focusedSlot = null;
					focusedArtwork = null;
					cursorPillVisible = false;
					fullResManager.release();
					targetU = currentU - getWalkOffset();
					startGlideTo(getWalkPose(targetU));
				};

				const stepHall = (dir: 1 | -1) => {
					if (focusedSlot) {
						stepBack();
						return;
					}
					if (glideActive) {
						glideActive = false;
						targetU = pose.u;
					}
					introActive = false;
					const D = getWalkOffset();
					targetU = (Math.round((targetU + D) / STEP_U) + dir) * STEP_U - D;
					requestRender();
				};

				const stepFocused = (dir: -1 | 1) => {
					if (!focusedSlot) return;
					const wallSlots = slots.filter((s) => s.wall === focusedSlot!.wall);
					const currentIdx = wallSlots.indexOf(focusedSlot);
					if (currentIdx === -1 || wallSlots.length < 2) return;
					// On outer wall, viewer's right (+1) is decreasing u; on inner wall, viewer's right (+1) is increasing u
					const delta = focusedSlot.wall === 'outer' ? -dir : dir;
					const nextIdx = (currentIdx + delta + wallSlots.length) % wallSlots.length;
					focusSlot(wallSlots[nextIdx]);
				};

				stepBackFn = stepBack;
				stepFocusedFn = stepFocused;
				turnBenchFn = turnAroundOnBench;
				standUpBenchFn = standUpFromBench;
				openFocusedFn = () => {
					if (focusedSlot) {
						openSlot(focusedSlot);
					}
				};
				focusByIdFn = (id: string) => {
					const matched = slots.find((s) => s.artwork.id === id);
					if (matched) focusSlot(matched);
				};

				// Raycaster
				const raycaster = new THREE.Raycaster();
				const pointerNdc = new THREE.Vector2();

				const hitTestSlot = (clientX: number, clientY: number): HallSlotMeta | null => {
					const rect = renderer.domElement.getBoundingClientRect();
					if (rect.width <= 0 || rect.height <= 0) return null;
					pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
					pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
					raycaster.setFromCamera(pointerNdc, camera);
					const hits = raycaster.intersectObjects(raycastTargets, false);
					if (hits.length === 0) return null;
					if (hits[0].object.userData.blocking) return null;
					return (hits[0].object.userData.slot as HallSlotMeta) ?? null;
				};

				// Input handling (wheel + pointer drag + tap/click)
				const dom = renderer.domElement;
				let ptrDown = false;
				let ptrMoved = false;
				let ptrStartX = 0;
				let ptrStartY = 0;
				let ptrStartU = 0;
				let activePtrId: number | null = null;

				const handleWheel = (e: WheelEvent) => {
					e.preventDefault();
					if (focusedSlot) {
						stepBack();
						return;
					}
					if (activeBenchU !== null) {
						standUpFromBench();
						return;
					}
					if (glideActive) {
						glideActive = false;
						targetU = pose.u;
					}
					introActive = false;
					const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
					targetU += delta * 0.000255;
					requestRender();
				};

				const handlePointerDown = (e: PointerEvent) => {
					if (!e.isPrimary) return;
					if (e.pointerType === 'mouse' && e.button !== 0) return;
					ptrDown = true;
					ptrMoved = false;
					activePtrId = e.pointerId;
					ptrStartX = e.clientX;
					ptrStartY = e.clientY;
					ptrStartU = targetU;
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
								ptrStartU = targetU;
								ptrStartX = e.clientX;
								ptrStartY = e.clientY;
								return;
							}
							if (activeBenchU !== null) {
								standUpFromBench();
								ptrStartU = targetU;
								ptrStartX = e.clientX;
								ptrStartY = e.clientY;
								return;
							}
							if (glideActive) {
								glideActive = false;
								targetU = pose.u;
								ptrStartU = pose.u;
							}
							introActive = false;
						}
						if (ptrMoved) {
							const sens = (smallMq.matches ? 0.0042 : 0.0022) / (Math.PI * 2);
							const primaryDelta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
							targetU = ptrStartU - primaryDelta * sens;
							requestRender();
						}
						return;
					}

					// Desktop hover cursor + floating OPEN pill
					if (e.pointerType === 'mouse') {
						const rect = dom.getBoundingClientRect();
						pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
						pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
						raycaster.setFromCamera(pointerNdc, camera);
						const droidHit = raycaster.intersectObject(hallDroid.hitTarget, false).length > 0;
						const benchHit = !droidHit && raycaster.intersectObjects(benchTargets, false).length > 0;
						const hit = droidHit || benchHit ? null : hitTestSlot(e.clientX, e.clientY);
						isHoveringPrint = droidHit || benchHit || hit !== null;
						if (focusedSlot && hit === focusedSlot) {
							cursorPillVisible = true;
							cursorPillX = e.clientX;
							cursorPillY = e.clientY;
						} else {
							cursorPillVisible = false;
						}
					}
				};

				const handlePointerCancel = (e: PointerEvent) => {
					if (!ptrDown || e.pointerId !== activePtrId) return;
					ptrDown = false;
					activePtrId = null;
					ptrMoved = false;
					isDragging = false;
				};

				const handlePointerUp = (e: PointerEvent) => {
					if (!ptrDown || e.pointerId !== activePtrId) return;
					ptrDown = false;
					activePtrId = null;
					const wasDrag = ptrMoved;
					ptrMoved = false;
					isDragging = false;

					if (wasDrag) return;

					// Check if user tapped the Padauk Rolling Droid -> toggle #3 Living S3 Ink Trail!
					const rect = dom.getBoundingClientRect();
					pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
					pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
					raycaster.setFromCamera(pointerNdc, camera);
					if (raycaster.intersectObject(hallDroid.hitTarget, false).length > 0) {
						droidTrailActive = !droidTrailActive;
						randomizeHallDroidPath();
						playDroidChirp(droidTrailActive ? 'happy' : 'curious');
						hallDroid.triggerExcitedHop();
						if (droidTrailActive) {
							droidPauseTimer = 0;
							trailEmitAccum = 0.14;
						}
						requestRender();
						return;
					}

					// Check if user tapped a gallery bench -> sit facing outer wall (or turn around if already seated)
					const benchHits = raycaster.intersectObjects(benchTargets, false);
					if (benchHits.length > 0) {
						const benchU = benchHits[0].object.userData.benchU as number | undefined;
						if (typeof benchU === 'number') {
							playUiClick();
							if (activeBenchU !== null && Math.abs(path.shortestDeltaU(activeBenchU, benchU)) < 0.02) {
								turnAroundOnBench();
							} else {
								sitOnBench(benchU, 'outer');
							}
							return;
						}
					}

					const hit = hitTestSlot(e.clientX, e.clientY);
					if (hit) {
						if (focusedSlot && hit === focusedSlot) {
							openSlot(hit);
						} else {
							focusSlot(hit);
						}
					} else if (focusedSlot) {
						stepBack();
					} else if (activeBenchU !== null) {
						standUpFromBench();
					}
				};

				const handlePointerLeave = () => {
					isHoveringPrint = false;
					cursorPillVisible = false;
				};

				const handleKeydown = (e: KeyboardEvent) => {
					if (e.key === 'Escape') {
						if (helpOpen) {
							e.preventDefault();
							closeTour();
							return;
						}
						if (focusedSlot) {
							e.preventDefault();
							stepBack();
							return;
						}
						if (activeBenchU !== null) {
							e.preventDefault();
							standUpFromBench();
							return;
						}
					}
					if (isInteractiveTarget(e.target)) return;

					if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
						e.preventDefault();
						if (focusedSlot) stepFocused(1);
						else stepHall(1);
					} else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
						e.preventDefault();
						if (focusedSlot) stepFocused(-1);
						else stepHall(-1);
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
						pose = getFocusPose(focusedSlot, pose.u);
						applyPoseToCamera(pose);
					}
					requestRender();
				};

				dom.addEventListener('wheel', handleWheel, { passive: false });
				dom.addEventListener('pointerdown', handlePointerDown);
				dom.addEventListener('pointermove', handlePointerMove);
				dom.addEventListener('pointerup', handlePointerUp);
				dom.addEventListener('pointercancel', handlePointerCancel);
				dom.addEventListener('pointerleave', handlePointerLeave);
				window.addEventListener('keydown', handleKeydown);
				window.addEventListener('resize', handleResize);
				smallMq.addEventListener('change', handleResize);

				// Render loop
				let rafId = 0;
				let prevTime = 0;

				const renderFrame = (now: number) => {
					rafId = 0;
					partialRafId = 0;
					if (disposed) return;

					const dt = prevTime > 0 ? Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000)) : 1 / 60;
					prevTime = now;
					let needsMoreFrames = false;

					if (introActive) {
						const t = Math.min(1, (now - introStart) / (introDuration * 1000));
						const ease = t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
						pose.u = introFrom.u + (introTo.u - introFrom.u) * ease;
						pose.offset = introFrom.offset + (introTo.offset - introFrom.offset) * ease;
						pose.yaw = introFrom.yaw + (introTo.yaw - introFrom.yaw) * ease;
						pose.y = introFrom.y + (introTo.y - introFrom.y) * ease;
						pose.pitch = introFrom.pitch + (introTo.pitch - introFrom.pitch) * ease;
						if (t >= 1) {
							introActive = false;
						} else {
							needsMoreFrames = true;
						}
					} else if (glideActive) {
						const t = Math.min(1, (now - glideStart) / (glideDuration * 1000));
						const eU = 1 - Math.pow(1 - t, 4); // quartic ease-out
						const eYaw = 1 - Math.pow(1 - t, 2); // quadratic ease-out (turn lags travel)
						const eOther = 1 - Math.pow(1 - t, 3); // cubic ease-out

						pose.u = glideFrom.u + (glideTo.u - glideFrom.u) * eU;
						pose.yaw = glideFrom.yaw + (glideTo.yaw - glideFrom.yaw) * eYaw;
						pose.offset = glideFrom.offset + (glideTo.offset - glideFrom.offset) * eOther;
						pose.y = glideFrom.y + (glideTo.y - glideFrom.y) * eOther;
						pose.pitch = glideFrom.pitch + (glideTo.pitch - glideFrom.pitch) * eOther;

						if (t >= 1) {
							glideActive = false;
							if (!focusedSlot) {
								targetU = pose.u;
							}
						} else {
							needsMoreFrames = true;
						}
					} else if (!focusedSlot && activeBenchU === null) {
						const walkBase = getWalkPose(targetU);
						if (reducedMq.matches) {
							pose = walkBase;
						} else {
							const diffU = targetU - pose.u;
							const diffOffset = walkBase.offset - pose.offset;
							const diffYaw = walkBase.yaw - pose.yaw;
							const diffY = walkBase.y - pose.y;
							const diffPitch = walkBase.pitch - pose.pitch;
							const settled =
								Math.abs(diffU) < 0.00004 &&
								Math.abs(diffOffset) < 0.0005 &&
								Math.abs(diffYaw) < 0.00025 &&
								Math.abs(diffY) < 0.0005 &&
								Math.abs(diffPitch) < 0.00025;

							if (settled) {
								pose = walkBase;
							} else {
								const alpha = 1 - Math.exp(-dt / 0.36);
								pose.u += diffU * alpha;
								pose.offset += diffOffset * alpha;
								pose.yaw += diffYaw * alpha;
								pose.y += diffY * alpha;
								pose.pitch += diffPitch * alpha;
								needsMoreFrames = true;
							}
						}
					}

					placeHallDroid(dt);
					if (!reducedMq.matches && !document.hidden) {
						needsMoreFrames = true;
					}

					applyPoseToCamera(pose);
					renderer.render(scene, camera);

					if (needsMoreFrames && !disposed) {
						rafId = requestAnimationFrame(renderFrame);
						partialRafId = rafId;
					} else {
						prevTime = 0;
					}
				};

				requestRender = () => {
					if (disposed || rafId) return;
					prevTime = 0;
					rafId = requestAnimationFrame(renderFrame);
					partialRafId = rafId;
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
						partialReturnTimer = returnFailsafeTimer;
					}
				} else {
					maybeStartEntrance();
				}
				requestRender();

				cleanupScene = () => {
					clearTimeout(loaderDelayTimer);
					clearTimeout(failsafeTimer);
					if (returnFailsafeTimer) clearTimeout(returnFailsafeTimer);
					cancelAnimationFrame(rafId);
					dom.removeEventListener('wheel', handleWheel);
					dom.removeEventListener('pointerdown', handlePointerDown);
					dom.removeEventListener('pointermove', handlePointerMove);
					dom.removeEventListener('pointerup', handlePointerUp);
					dom.removeEventListener('pointercancel', handlePointerCancel);
					dom.removeEventListener('pointerleave', handlePointerLeave);
					window.removeEventListener('keydown', handleKeydown);
					window.removeEventListener('resize', handleResize);
					smallMq.removeEventListener('change', handleResize);

					fullResManager.dispose();
					for (const res of disposables) {
						res.dispose();
					}
					renderer.dispose();
					if (dom.parentElement === container) {
						container.removeChild(dom);
					}
					stepBackFn = null;
					stepFocusedFn = null;
					openFocusedFn = null;
					focusByIdFn = null;
					rebuildLabelsFn = null;
					partialRenderer = null;
					partialRafId = 0;
					partialLoaderTimer = null;
					partialFailsafeTimer = null;
					partialReturnTimer = null;
				};
			} catch {
				if (cleanupScene) {
					cleanupScene();
					cleanupScene = null;
				} else {
					disposePartial();
				}
				if (disposed) return;
				if (artworkTransition.active?.direction === 'to-hall') {
					artworkTransition.completeFlight();
				}
				if (onFallbackToGrid) {
					onFallbackToGrid();
				} else {
					onSwitchToGrid();
				}
			}
		})();

		return () => {
			disposed = true;
			if (cleanupScene) {
				cleanupScene();
			} else {
				disposePartial();
			}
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
	<div class="hall-canvas" bind:this={mountEl} aria-hidden="true"></div>

	<!-- Keyboard & screen-reader accessible artwork directory -->
	<nav class="sr-only-artworks" aria-label={i18n.t.gallery.artworksNavLabel}>
		<ul>
			{#each artworks as art (art.id)}
				<li>
					<a
						href="/artworks/{art.slug}"
						onfocus={() => {
							keyboardFocusedTitle = getArtworkTitle(art);
							focusByIdFn?.(art.id);
						}}
						onblur={() => {
							keyboardFocusedTitle = '';
						}}
						onclick={(e) => {
							if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
							e.preventDefault();
							if (focusedArtwork?.id === art.id && openFocusedFn) {
								openFocusedFn();
							} else {
								openArtworkDetail(art);
							}
						}}
					>
						{getArtworkTitle(art)}
					</a>
				</li>
			{/each}
		</ul>
	</nav>

	{#if keyboardFocusedTitle}
		<div class="kbd-focus-pill" aria-live="polite">
			<strong>{keyboardFocusedTitle}</strong>
			<span>{i18n.t.gallery.pressEnterToOpen}</span>
		</div>
	{/if}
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
		<!-- One-time on-load Welcome Overlay (99 Dissolve fx-fade animation, runs once) -->
		{#if showWelcome}
			<div class="hall-welcome" aria-live="polite">
				<div class="hall-welcome__title" role="img" aria-label="Warmly welcome to Padauk Studio">
					<div class="fx-fade">
						{#each welcomeLine1Words as word, wIdx (wIdx)}
							<span class="fx-fade__word">{#each word as letter (letter.i)}<b aria-hidden="true" style:--i={letter.i}>{letter.ch}</b>{/each}</span>
						{/each}
					</div>
					<div class="fx-fade fx-fade--brand">
						{#each welcomeLine2Words as word, wIdx (wIdx)}
							<span class="fx-fade__word">{#each word as letter (letter.i)}<b aria-hidden="true" style:--i={letter.i}>{letter.ch}</b>{/each}</span>
						{/each}
					</div>
				</div>
				<p class="fx-fade--sub" aria-label="Greetings from MHK">
					Greetings from MHK
				</p>
			</div>
		{/if}

		<!-- Top-Right Info Button to open Hallway tour -->
		<button
			type="button"
			class="hud-help-btn"
			aria-label={i18n.t.gallery.studioHelpTitle}
			title={i18n.t.gallery.studioHelpTitle}
			onclick={() => {
				playUiClick();
				openTour();
			}}
		>
			<Info size={18} weight="bold" />
		</button>

		<!-- Centered glassmorphism Hallway tour box with zoom in/out animation -->
		{#if helpOpen}
			<div class="hall-tour" role="region" aria-label={i18n.t.gallery.studioHelpTitle}>
				<div
					class="hall-tour__card"
					transition:scale={{ start: 0.88, duration: 360, opacity: 0, easing: cubicOut }}
				>
					<button
						type="button"
						class="hall-tour__close"
						aria-label={i18n.t.gallery.closeDialog}
						onclick={closeTour}
					>
						<X size={16} weight="bold" />
					</button>
					<div class="hall-tour__items">
						<div class="hall-tour__item">
							<ArrowsDownUp size={26} weight="light" />
							<span>{i18n.t.gallery.hallTourScroll}</span>
						</div>
						<div class="hall-tour__item">
							<MagnifyingGlassPlus size={26} weight="light" />
							<span>{i18n.t.gallery.hallTourZoom}</span>
						</div>
					</div>
				</div>
			</div>
		{/if}

		<!-- Bottom-Left Circular Lofi Play / Pause Button (matches mode-tab height) -->
		<button
			type="button"
			data-lofi-toggle
			class={[
				'lofi-circle-btn',
				studioLofi.isPlaying && 'lofi-circle-btn--playing',
				focusedArtwork && 'hall-mobile-hidden'
			]}
			aria-label={studioLofi.isPlaying ? i18n.t.gallery.lofiPause : i18n.t.gallery.lofiPlay}
			aria-pressed={studioLofi.isPlaying}
			title={studioLofi.isPlaying ? i18n.t.gallery.lofiPause : i18n.t.gallery.lofiPlay}
			onclick={() => {
				playUiClick();
				studioLofi.toggle();
			}}
		>
			{#if studioLofi.isPlaying}
				<AudioToneVisualizer audio={studioLofi.audioElement} active={studioLofi.isPlaying} bars={4} size={18} />
			{:else}
				<Play size={17} weight="fill" />
			{/if}
		</button>

		<!-- Focused Artwork Left/Right Wall Navigation Arrows (desktop flanks painting; mobile sits above focus bar) -->
		{#if focusedArtwork}
			<div class="focus-nav" role="group" aria-label="Adjacent artworks">
				<button
					type="button"
					class="focus-nav__btn focus-nav__btn--prev"
					aria-label={i18n.t.gallery.previous}
					title={i18n.t.gallery.previous}
					onclick={() => stepFocusedFn?.(-1)}
				>
					<ArrowLeft size={18} weight="bold" />
				</button>
				<button
					type="button"
					class="focus-nav__btn focus-nav__btn--next"
					aria-label={i18n.t.gallery.next}
					title={i18n.t.gallery.next}
					onclick={() => stepFocusedFn?.(1)}
				>
					<ArrowRight size={18} weight="bold" />
				</button>
			</div>

			<!-- Focused Artwork Quick Action Bar (slim pill at bottom so artwork & wall label stay unobstructed) -->
			<div class="focus-bar">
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
		{:else if seatedOnBench}
			<div class="focus-bar">
				<button
					type="button"
					class="focus-btn focus-btn--primary"
					onclick={() => turnBenchFn?.()}
				>
					<ArrowsClockwise size={15} weight="bold" />
					<span>{i18n.pick('Turn around', 'တစ်ဖက်လှည့်ကြည့်မည်')}</span>
				</button>
				<button
					type="button"
					class="focus-btn focus-btn--glass"
					onclick={() => standUpBenchFn?.()}
				>
					{i18n.pick('Stand up', 'ထရပ်မည်')}
				</button>
			</div>
		{/if}

		<!-- Bottom Left Studio Caption (Desktop) -->
		<div class={['hall-caption', (focusedArtwork || seatedOnBench) && 'hall-mobile-hidden']}>
			<span class="hall-caption__kicker">{i18n.t.gallery.hallKicker}</span>
			<div class="hall-caption__row">
				<h1 class={[i18n.locale === 'my' && 'hall-caption__title--my']}>{i18n.t.studioName}</h1>
				<span class="hall-caption__count">{artworks.length} {i18n.t.gallery.artworksCount}</span>
			</div>
		</div>

		<!-- Bottom Right View Toggle -->
		<div class={['hall-controls-right', (focusedArtwork || seatedOnBench) && 'hall-mobile-hidden']}>
			<div class="view-toggle" role="group" aria-label="Gallery view mode">
				<button
					type="button"
					class="view-toggle__btn view-toggle__btn--active"
					aria-pressed="true"
					aria-label={i18n.t.gallery.viewHall}
					title={i18n.t.gallery.viewHall}
				>
					<Buildings size={15} weight="bold" />
					<span>{i18n.t.gallery.viewHall}</span>
				</button>
				{#if onSwitchToStudio}
					<button
						type="button"
						class="view-toggle__btn"
						aria-pressed="false"
						aria-label={i18n.t.gallery.viewStudio}
						title={i18n.t.gallery.viewStudio}
						onclick={onSwitchToStudio}
					>
						<Palette size={15} weight="bold" />
						<span>{i18n.t.gallery.viewStudio}</span>
					</button>
				{/if}
				<button
					type="button"
					class="view-toggle__btn"
					aria-pressed="false"
					aria-label={i18n.t.gallery.viewGrid}
					title={i18n.t.gallery.viewGrid}
					onclick={onSwitchToGrid}
				>
					<SquaresFour size={15} weight="bold" />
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

	.sr-only-artworks {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	.kbd-focus-pill {
		position: fixed;
		left: 50%;
		top: calc(var(--nav-height) + 1rem);
		transform: translateX(-50%);
		z-index: 28;
		pointer-events: none;
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.4rem 0.9rem;
		border-radius: var(--radius-pill);
		background-color: rgba(24, 24, 24, 0.9);
		border: 1.5px solid var(--color-primary);
		box-shadow: 0 10px 28px rgba(0, 0, 0, 0.45);
		font-size: var(--text-xs);
		color: #f8f5ef;
	}

	.kbd-focus-pill span {
		color: rgba(246, 241, 231, 0.72);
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

	/* One-time on-load Welcome Message (99 Dissolve fx-fade, positioned in lower floor area) */
	.hall-welcome {
		position: fixed;
		inset: 0;
		z-index: 26;
		pointer-events: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: flex-end;
		gap: 1.45rem;
		padding: 1.5rem 1.5rem calc(64px + env(safe-area-inset-bottom) + 5.75rem);
		text-align: center;
	}

	.hall-welcome__title {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.15rem;
	}

	@media (min-width: 768px) {
		.hall-welcome {
			padding-bottom: 5.25rem;
		}
	}

	.fx-fade {
		--ink: #f8f5ef;
		font-family: var(--font-display);
		font-size: clamp(1.55rem, 4.5vw, 2.65rem);
		font-weight: 600;
		line-height: 1.18;
		letter-spacing: normal;
		color: var(--ink);
		text-shadow: 0 6px 28px rgba(0, 0, 0, 0.72);
		display: inline-flex;
		flex-wrap: nowrap;
		justify-content: center;
		column-gap: 0.28em;
	}

	.fx-fade--brand {
		color: var(--color-primary);
		font-size: clamp(1.85rem, 5.2vw, 3.1rem);
	}

	.fx-fade--sub {
		font-family: var(--font-body);
		font-size: clamp(0.8rem, 2.2vw, 0.95rem);
		font-weight: 500;
		line-height: 1.4;
		letter-spacing: 0.04em;
		text-transform: capitalize;
		color: rgba(248, 245, 239, 0.84);
		text-shadow: 0 2px 14px rgba(0, 0, 0, 0.78);
		opacity: 0;
		animation: fx-fade 5.4s ease-in-out 1 forwards;
		animation-delay: 0.65s;
	}

	.fx-fade__word {
		display: inline-flex;
		white-space: nowrap;
	}

	.fx-fade b {
		font-weight: inherit;
		display: inline-block;
		opacity: 0;
		animation: fx-fade 5.4s ease-in-out 1 forwards;
		animation-delay: calc(var(--i) * 0.04s);
	}

	@keyframes fx-fade {
		0% {
			opacity: 0;
			transform: translateY(8px);
			filter: blur(6px);
		}
		10%,
		88% {
			opacity: 1;
			transform: translateY(0);
			filter: blur(0);
		}
		100% {
			opacity: 0;
			transform: translateY(-8px);
			filter: blur(6px);
		}
	}

	/* Bottom-Left Circular Lofi Play / Pause Button (matches mode-tab 44px height) */
	.lofi-circle-btn {
		position: absolute;
		left: 1rem;
		bottom: calc(64px + env(safe-area-inset-bottom) + 0.9rem);
		width: 44px;
		height: 44px;
		border-radius: var(--radius-pill);
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--text-primary);
		background: rgba(24, 24, 24, 0.58);
		backdrop-filter: blur(20px) saturate(160%);
		-webkit-backdrop-filter: blur(20px) saturate(160%);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow:
			0 10px 28px rgba(0, 0, 0, 0.38),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) var(--ease-out);

		&:hover {
			background: rgba(36, 36, 36, 0.76);
			border-color: rgba(255, 255, 255, 0.28);
			transform: translateY(-1px);
		}

		&:active {
			transform: scale(0.96);
		}
	}

	.lofi-circle-btn--playing {
		border-color: rgba(250, 179, 4, 0.55);
		color: var(--color-primary);
	}

	@media (min-width: 768px) {
		.lofi-circle-btn {
			left: 1.75rem;
			bottom: 5.9rem;
		}
	}

	/* Focused Artwork Prev/Next Glass Circle Buttons */
	.focus-nav {
		position: absolute;
		left: 50%;
		bottom: calc(64px + env(safe-area-inset-bottom) + 4.45rem);
		transform: translateX(-50%);
		display: inline-flex;
		align-items: center;
		gap: 0.75rem;
		pointer-events: none;
		z-index: 22;
	}

	.focus-nav__btn {
		pointer-events: auto;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-pill);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: var(--text-primary);
		background: rgba(24, 24, 24, 0.58);
		backdrop-filter: blur(20px) saturate(160%);
		-webkit-backdrop-filter: blur(20px) saturate(160%);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow:
			0 10px 28px rgba(0, 0, 0, 0.38),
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
			transform: scale(1.04);
		}

		&:active {
			transform: scale(0.95);
		}
	}

	@media (min-width: 768px) and (max-width: 1179px) {
		.focus-nav {
			bottom: 5.5rem;
		}
	}

	@media (min-width: 1180px) {
		.focus-nav {
			inset: 0;
			left: 0;
			bottom: 0;
			transform: none;
			display: block;
		}

		.focus-nav__btn {
			position: absolute;
			top: 44%;
			transform: translateY(-50%);

			&:hover {
				transform: translateY(-50%) scale(1.05);
			}

			&:active {
				transform: translateY(-50%) scale(0.95);
			}
		}

		.focus-nav__btn--prev {
			left: calc(50% - clamp(210px, 22vw, 310px));
		}

		.focus-nav__btn--next {
			right: calc(50% - clamp(210px, 22vw, 310px));
		}
	}

	/* Focused Artwork Glass Action Pill */
	.focus-bar {
		position: absolute;
		left: 50%;
		bottom: calc(64px + env(safe-area-inset-bottom) + 0.85rem);
		transform: translateX(-50%);
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		max-width: calc(100vw - 2rem);
		padding: 0.35rem;
		border-radius: var(--radius-pill);
		background: rgba(24, 24, 24, 0.64);
		backdrop-filter: blur(22px) saturate(160%);
		-webkit-backdrop-filter: blur(22px) saturate(160%);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow:
			0 12px 32px rgba(0, 0, 0, 0.45),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
		animation: focusBarIn 240ms var(--ease-out) both;
	}

	@media (min-width: 768px) {
		.focus-bar {
			bottom: 1.5rem;
		}
	}

	.hall-mobile-hidden {
		opacity: 0;
		pointer-events: none;
		transition: opacity 180ms var(--ease-out);
	}

	.hall-mobile-hidden .view-toggle {
		pointer-events: none;
	}

	@media (min-width: 768px) {
		.hall-mobile-hidden {
			opacity: 1;
		}

		.lofi-circle-btn.hall-mobile-hidden,
		.hall-mobile-hidden .view-toggle {
			pointer-events: auto;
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

	.hall-caption h1.hall-caption__title--my {
		font-family: var(--font-logo-my);
		font-weight: 400;
		letter-spacing: 0;
		line-height: 1.35;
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

	@media (max-width: 1179px) {
		.hall-mobile-hidden {
			opacity: 0;
			pointer-events: none;
		}
	}

	@media (max-width: 767px) {
		.hall-controls-right .view-toggle__btn {
			width: 36px;
			padding: 0;
		}

		.hall-controls-right .view-toggle__btn span {
			display: none;
		}
	}

	/* Top-Right Info Button */
	.hud-help-btn {
		position: fixed;
		top: calc(var(--nav-height) + env(safe-area-inset-top, 0px) + 0.85rem);
		right: 1rem;
		pointer-events: auto;
		width: 36px;
		height: 36px;
		border-radius: var(--radius-pill);
		background-color: rgba(24, 24, 24, 0.58);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
		border: 1px solid rgba(255, 255, 255, 0.16);
		color: rgba(255, 255, 255, 0.9);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: rgba(36, 36, 36, 0.82);
			border-color: rgba(250, 179, 4, 0.55);
			color: var(--color-primary);
		}
	}

	@media (min-width: 768px) {
		.hud-help-btn {
			right: 1.75rem;
		}
	}

	/* Centered glassmorphism Hallway tour box (matches Home Studio) */
	.hall-tour {
		position: fixed;
		inset: 0;
		z-index: 26;
		pointer-events: none;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1rem;
	}

	.hall-tour__card {
		position: relative;
		pointer-events: auto;
		padding: 1.5rem 2.25rem 1.35rem;
		border-radius: 18px;
		background-color: rgba(24, 24, 24, 0.56);
		backdrop-filter: blur(20px) saturate(160%);
		-webkit-backdrop-filter: blur(20px) saturate(160%);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow:
			0 16px 40px rgba(0, 0, 0, 0.36),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
	}

	.hall-tour__close {
		position: absolute;
		top: 0.6rem;
		right: 0.6rem;
		width: 28px;
		height: 28px;
		border-radius: var(--radius-pill);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: rgba(248, 245, 239, 0.72);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: rgba(255, 255, 255, 0.14);
			color: #ffffff;
		}
	}

	.hall-tour__items {
		display: flex;
		flex-direction: row;
		align-items: center;
		justify-content: center;
		gap: clamp(1.25rem, 4.5vw, 2.5rem);
	}

	.hall-tour__item {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.45rem;
		color: rgba(248, 245, 239, 0.94);
		text-align: center;
		font-size: 12px;
		font-weight: 500;
		letter-spacing: 0.02em;
	}

	@media (max-width: 480px) {
		.hall-tour__card {
			padding: 1.5rem 1.35rem 1.25rem;
		}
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
		.hall-welcome,
		.hall-tour__card,
		.focus-bar,
		.cursor-pill {
			transition: none;
			animation: none;
		}

		.fx-fade b {
			animation: none;
			opacity: 1;
			filter: none;
			transform: none;
		}
	}
</style>
