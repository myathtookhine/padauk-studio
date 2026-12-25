<script lang="ts">
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import ArrowRight from 'phosphor-svelte/lib/ArrowRight';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import Cube from 'phosphor-svelte/lib/Cube';
	import HouseLine from 'phosphor-svelte/lib/HouseLine';
	import Pause from 'phosphor-svelte/lib/Pause';
	import Play from 'phosphor-svelte/lib/Play';
	import SquaresFour from 'phosphor-svelte/lib/SquaresFour';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { galleryView } from '$lib/stores/galleryView.svelte';
	import { galleryAudio } from '$lib/stores/galleryAudio.svelte';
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
	let keyboardFocusedTitle = $state('');
	let cursorPillVisible = $state(false);
	let cursorPillX = $state(0);
	let cursorPillY = $state(0);
	let isSmallScreen = $state(false);

	// Hooks exposed from the WebGL effect so buttons/keys can drive the hall
	let stepHallFn: ((dir: 1 | -1) => void) | null = null;
	let stepBackFn: (() => void) | null = null;
	let openFocusedFn: (() => void) | null = null;
	let focusByIdFn: ((id: string) => void) | null = null;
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

	// Play ambient background music while in Gallery mode and fade out when leaving
	$effect(() => {
		if (!studioConfig.features.galleryMusic) return;
		galleryAudio.enterGallery();
		return () => {
			galleryAudio.leaveGallery();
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

				// Ring corridor geometry — dynamically expands gently if gallery exceeds 36 artworks
				const OUTER_SLOTS = Math.max(36, Math.min(72, currentArtworks.length));
				const R = Math.max(18, (OUTER_SLOTS * 3.14) / (Math.PI * 2));
				const RIN = R - 5.8;
				const INNER_SLOTS = Math.max(24, Math.round((RIN / R) * OUTER_SLOTS));
				const H = 6.2;
				const PY = 1.98;
				const STEP = (Math.PI * 2) / OUTER_SLOTS;

				const track = <T extends { dispose: () => void }>(res: T): T => {
					disposables.push(res);
					return res;
				};

				const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
				const outerAngles: number[] = [];
				for (let s = 0; s < OUTER_SLOTS; s++) outerAngles.push(s * STEP);
				const innerAngles: number[] = [];
				for (let k = 0; k < INNER_SLOTS; k++) {
					innerAngles.push(((k + 0.5) * Math.PI * 2) / INNER_SLOTS);
				}

				// Build ring corridor architecture, track lights, and benches
				const { innerWall, trackRailY } = buildHallRoom(
					THREE,
					scene,
					{ R, RIN, H, PY, OUTER_SLOTS, INNER_SLOTS, outerAngles, innerAngles, maxAniso },
					track
				);

				// Realistic museum lighting system (tracks overhead fixtures & focused painting)
				const hallLighting = createHallLighting(
					THREE,
					scene,
					{ R, RIN, PY, trackRailY, outerAngles, innerAngles },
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

				const mountSlot = (artwork: Artwork, wall: 'outer' | 'inner', angle: number) =>
					mountHallSlot({
						THREE,
						scene,
						artwork,
						wall,
						angle,
						R,
						RIN,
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
					mountSlot(art, 'outer', s * STEP);
				}

				for (let k = 0; k < INNER_SLOTS; k++) {
					const art = currentArtworks[(k + innerOffset) % currentArtworks.length];
					mountSlot(art, 'inner', ((k + 0.5) * Math.PI * 2) / INNER_SLOTS);
				}

				// Camera pose system
				const isPortraitSmall = () => smallMq.matches && window.innerHeight > window.innerWidth;
				const getWalkOffset = () => (isPortraitSmall() ? 0.14 + 0.52 * STEP : 0.14);
				const cameraGeom = { R, RIN, PY };

				const getWalkPose = (th: number): HallCameraPose =>
					getHallWalkPose(th, R, isPortraitSmall());

				const getFocusPose = (slot: HallSlotMeta, currentTh: number): HallCameraPose =>
					getHallFocusPose(
						slot,
						currentTh,
						cameraGeom,
						isPortraitSmall(),
						camera.fov,
						container.clientWidth || window.innerWidth,
						container.clientHeight || window.innerHeight
					);

				// Starting angle & return-from-detail state
				const returningTransition =
					artworkTransition.active?.direction === 'to-hall' ? artworkTransition.active : null;
				const returnArtId = returningTransition?.artworkId ?? galleryView.lastArtworkId;

				let matchingReturnSlot: HallSlotMeta | null = null;
				if (returnArtId) {
					matchingReturnSlot =
						slots.find((s) => s.wall === 'outer' && s.artwork.id === returnArtId) ?? null;
				}

				const startSlotAngle = matchingReturnSlot ? matchingReturnSlot.angle : 0;
				let targetTh = startSlotAngle + getWalkOffset();
				let pose: HallCameraPose =
					returningTransition && matchingReturnSlot
						? getFocusPose(matchingReturnSlot, matchingReturnSlot.angle)
						: getWalkPose(targetTh);

				// Entrance animation state
				let introActive = false;
				let introStart = 0;
				const introDuration = 1.3;
				let introFrom: HallCameraPose = { ...pose, th: pose.th + 0.16, r: pose.r - 0.35 };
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
					applyHallPoseToCamera(camera, p);
					hallLighting.update(p.th, focusedSlot);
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

					introTo = getWalkPose(targetTh);
					introFrom = { ...introTo, th: introTo.th + 0.16, r: introTo.r - 0.35 };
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
						targetTh = nextPose.th;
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

				const focusSlot = (slot: HallSlotMeta) => {
					focusedSlot = slot;
					focusedArtwork = slot.artwork;
					cursorPillVisible = false;
					const targetPose = getFocusPose(slot, pose.th);
					startGlideTo(targetPose);

					const coverUrl = slot.artwork.images?.[0]?.url;
					const mat = artMaterials.get(slot.artwork.id);
					if (coverUrl && mat && mat !== placeholderMat) {
						fullResManager.upgrade(slot.artwork.id, coverUrl, mat);
					}
				};

				onArtworkResized = (artworkId: string) => {
					if (focusedSlot && focusedSlot.artwork.id === artworkId) {
						startGlideTo(getFocusPose(focusedSlot, pose.th));
					}
				};

				const stepBack = () => {
					if (!focusedSlot) return;
					const currentTh = pose.th;
					focusedSlot = null;
					focusedArtwork = null;
					cursorPillVisible = false;
					fullResManager.release();
					targetTh = currentTh + getWalkOffset();
					startGlideTo(getWalkPose(targetTh));
				};

				const stepHall = (dir: 1 | -1) => {
					if (focusedSlot) {
						stepBack();
						return;
					}
					if (glideActive) {
						glideActive = false;
						targetTh = pose.th;
					}
					introActive = false;
					const D = getWalkOffset();
					targetTh = (Math.round((targetTh - D) / STEP) - dir) * STEP + D;
					requestRender();
				};

				stepHallFn = stepHall;
				stepBackFn = stepBack;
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
				let ptrStartTh = 0;
				let activePtrId: number | null = null;

				const handleWheel = (e: WheelEvent) => {
					e.preventDefault();
					if (focusedSlot) {
						stepBack();
						return;
					}
					if (glideActive) {
						glideActive = false;
						targetTh = pose.th;
					}
					introActive = false;
					const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
					targetTh -= delta * 0.0016;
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
							if (glideActive) {
								glideActive = false;
								targetTh = pose.th;
								ptrStartTh = pose.th;
							}
							introActive = false;
						}
						if (ptrMoved) {
							const sens = smallMq.matches ? 0.0042 : 0.0022;
							const primaryDelta = Math.abs(dx) > Math.abs(dy) ? dx : dy;
							targetTh = ptrStartTh + primaryDelta * sens;
							requestRender();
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
					if (e.key === 'Escape' && focusedSlot) {
						e.preventDefault();
						stepBack();
						return;
					}
					if (isInteractiveTarget(e.target)) return;

					if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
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
						pose.th = introFrom.th + (introTo.th - introFrom.th) * ease;
						pose.r = introFrom.r + (introTo.r - introFrom.r) * ease;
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
						} else {
							needsMoreFrames = true;
						}
					} else if (!focusedSlot) {
						const walkBase = getWalkPose(targetTh);
						if (reducedMq.matches) {
							pose = walkBase;
						} else {
							const diffTh = targetTh - pose.th;
							const diffR = walkBase.r - pose.r;
							const diffYaw = walkBase.yaw - pose.yaw;
							const diffY = walkBase.y - pose.y;
							const diffPitch = walkBase.pitch - pose.pitch;
							const settled =
								Math.abs(diffTh) < 0.00025 &&
								Math.abs(diffR) < 0.0005 &&
								Math.abs(diffYaw) < 0.00025 &&
								Math.abs(diffY) < 0.0005 &&
								Math.abs(diffPitch) < 0.00025;

							if (settled) {
								pose = walkBase;
							} else {
								const alpha = 1 - Math.exp(-dt / 0.36);
								pose.th += diffTh * alpha;
								pose.r += diffR * alpha;
								pose.yaw += diffYaw * alpha;
								pose.y += diffY * alpha;
								pose.pitch += diffPitch * alpha;
								needsMoreFrames = true;
							}
						}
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
					stepHallFn = null;
					stepBackFn = null;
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
		{#if studioConfig.features.galleryMusic}
			<!-- Top-Right Ambient Music Play / Pause Control -->
			<button
				type="button"
				data-audio-toggle
				class={['hall-audio-btn', galleryAudio.isPlaying && 'hall-audio-btn--playing']}
				aria-label={galleryAudio.isPlaying ? i18n.t.gallery.musicPause : i18n.t.gallery.musicPlay}
				aria-pressed={galleryAudio.isPlaying}
				title={galleryAudio.isPlaying ? i18n.t.gallery.musicPause : i18n.t.gallery.musicPlay}
				onclick={() => galleryAudio.toggle()}
			>
				{#if galleryAudio.isPlaying}
					<Pause size={14} weight="fill" />
				{:else}
					<Play size={14} weight="fill" />
				{/if}
				<span class={['audio-eq', galleryAudio.isPlaying && 'audio-eq--playing']} aria-hidden="true">
					<span></span>
					<span></span>
					<span></span>
				</span>
			</button>
		{/if}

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
		<div
			class={['hall-arrows', focusedArtwork && 'hall-mobile-hidden']}
			role="group"
			aria-label="Walk gallery hall"
		>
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

		<!-- Focused Artwork Quick Action Bar (slim pill at bottom so artwork & wall label stay unobstructed) -->
		{#if focusedArtwork}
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
		{/if}

		<!-- Bottom Left Studio Caption (Desktop) -->
		<div class="hall-caption">
			<span class="hall-caption__kicker">{i18n.t.gallery.hallKicker}</span>
			<div class="hall-caption__row">
				<h1 class={[i18n.locale === 'my' && 'hall-caption__title--my']}>{i18n.t.studioName}</h1>
				<span class="hall-caption__count">{artworks.length} {i18n.t.gallery.artworksCount}</span>
			</div>
		</div>

		<!-- Bottom Right View Toggle -->
		<div class={['hall-controls-right', focusedArtwork && 'hall-mobile-hidden']}>
			<div class="view-toggle" role="group" aria-label="Gallery view mode">
				<button
					type="button"
					class="view-toggle__btn view-toggle__btn--active"
					aria-pressed="true"
					aria-label={i18n.t.gallery.viewHall}
					title={i18n.t.gallery.viewHall}
				>
					<Cube size={15} weight="bold" />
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
						<HouseLine size={15} weight="bold" />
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

	/* Top-Right Ambient Music Play / Pause Button */
	.hall-audio-btn {
		position: absolute;
		top: calc(var(--nav-height) + env(safe-area-inset-top) + 0.85rem);
		right: 1rem;
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.45rem;
		height: 40px;
		min-width: 44px;
		padding: 0 0.8rem;
		border-radius: var(--radius-pill);
		color: var(--text-primary);
		background: rgba(24, 24, 24, 0.56);
		backdrop-filter: blur(20px) saturate(160%);
		-webkit-backdrop-filter: blur(20px) saturate(160%);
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
			background: rgba(36, 36, 36, 0.72);
			border-color: rgba(255, 255, 255, 0.28);
			transform: translateY(-1px);
		}

		&:active {
			transform: scale(0.96);
		}
	}

	.hall-audio-btn--playing {
		border-color: rgba(255, 193, 7, 0.34);
	}

	@media (min-width: 768px) {
		.hall-audio-btn {
			top: calc(var(--nav-height) + 1rem);
			right: 1.75rem;
		}
	}

	.audio-eq {
		display: inline-flex;
		align-items: flex-end;
		gap: 2.5px;
		height: 12px;
	}

	.audio-eq span {
		display: block;
		width: 2px;
		height: 4px;
		border-radius: 2px;
		background-color: rgba(255, 255, 255, 0.42);
		transform-origin: bottom;
		transition:
			height 180ms var(--ease-out),
			background-color 180ms var(--ease-out);
	}

	.audio-eq--playing span {
		background-color: var(--color-primary);
		animation: audioBarBounce 1.1s ease-in-out infinite;
	}

	.audio-eq--playing span:nth-child(1) {
		height: 8px;
		animation-delay: 0s;
	}

	.audio-eq--playing span:nth-child(2) {
		height: 12px;
		animation-duration: 0.85s;
		animation-delay: 0.2s;
	}

	.audio-eq--playing span:nth-child(3) {
		height: 6px;
		animation-duration: 1.25s;
		animation-delay: 0.4s;
	}

	@keyframes audioBarBounce {
		0%,
		100% {
			transform: scaleY(0.4);
		}
		50% {
			transform: scaleY(1);
		}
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

		.hall-arrows.hall-mobile-hidden,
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

	@media (max-width: 767px) {
		.hall-controls-right .view-toggle__btn {
			width: 36px;
			padding: 0;
		}

		.hall-controls-right .view-toggle__btn span {
			display: none;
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
		line-height: 1.95;
		gap: 0.25rem;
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
		.cursor-pill,
		.audio-eq--playing span {
			transition: none;
			animation: none;
		}
	}
</style>
