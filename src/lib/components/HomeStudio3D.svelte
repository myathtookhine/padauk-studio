<script lang="ts">
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import Cube from 'phosphor-svelte/lib/Cube';
	import HouseLine from 'phosphor-svelte/lib/HouseLine';
	import Pause from 'phosphor-svelte/lib/Pause';
	import Play from 'phosphor-svelte/lib/Play';
	import Question from 'phosphor-svelte/lib/Question';
	import SquaresFour from 'phosphor-svelte/lib/SquaresFour';
	import X from 'phosphor-svelte/lib/X';
	import BrandLogo from '$components/BrandLogo.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { galleryView, type GalleryViewMode } from '$lib/stores/galleryView.svelte';
	import { studioLofi } from '$lib/stores/studioLofi.svelte';
	import { artworkTransition, type FlyerRect } from '$lib/stores/artworkTransition.svelte';
	import { isUntitledArtwork } from '$lib/utils/artwork';
	import { hasStoredImageDimensions } from '$lib/studio3d/sizing';
	import { createFullResTextureManager, loadArtworkTexture } from '$lib/studio3d/textureLoader';
	import { buildStudioRoom } from '$lib/studio3d/room';
	import { buildStudioProps } from '$lib/studio3d/props';
	import {
		buildStudioArtworks,
		computeFocusPose,
		MAX_STUDIO_ARTWORKS,
		selectStudioArtworks,
		type StudioArtworkSlot
	} from '$lib/studio3d/placements';
	import { isInteractiveTarget, trapDialogFocus } from '$lib/studio3d/a11y';
	import {
		createInitialNavState,
		EYE_HEIGHT,
		lerpAngle,
		MAX_PITCH,
		MIN_PITCH,
		resolveStudioCollision,
		stepForward,
		stepStrafe,
		type NavState
	} from '$lib/studio3d/navigation';
	import type { Artwork } from '$types/studio';
	import type * as ThreeTypes from 'three';

	const HELP_SEEN_KEY = 'padauk_home_studio_help_seen_v1';
	const WELCOME_MESSAGE = 'Warmly welcome to Padauk Studio';

	interface Props {
		artworks: Artwork[];
		showHallOption?: boolean;
		onSwitchMode: (mode: GalleryViewMode) => void;
		onFallbackToGrid?: () => void;
		onReady?: () => void;
	}

	let { artworks, showHallOption = true, onSwitchMode, onFallbackToGrid, onReady }: Props = $props();

	let mountEl = $state<HTMLDivElement | null>(null);
	let veilHidden = $state(artworkTransition.active?.direction === 'to-hall');
	let sceneReady = $state(artworkTransition.active?.direction === 'to-hall');
	let loadedTextures = $state(0);
	let totalTextures = $state(0);
	let showLoader = $state(false);
	let isDragging = $state(false);
	let isHoveringPrint = $state(false);
	let focusedArtwork = $state<Artwork | null>(null);
	let peekingBalcony = $state(false);
	let blankCanvasOpen = $state(false);
	let doodleCanvasEl = $state<HTMLCanvasElement | null>(null);
	let doodleColor = $state('#fab304');
	let isDoodling = false;
	let helpOpen = $state(false);
	let helpDialogEl = $state<HTMLDivElement | null>(null);
	let blankDialogEl = $state<HTMLDivElement | null>(null);
	let keyboardFocusedTitle = $state('');
	let typedWelcome = $state('');
	let welcomeDone = $state(false);

	const displayedArtworks = $derived(
		selectStudioArtworks(
			artworks,
			artworkTransition.active?.direction === 'to-hall'
				? artworkTransition.active.artworkId
				: galleryView.lastArtworkId
		)
	);

	function getArtworkTitle(art: Artwork): string {
		return isUntitledArtwork(art) ? i18n.t.gallery.untitled : i18n.pick(art.title_en, art.title_my);
	}

	$effect(() => {
		if (!browser || !helpOpen || !helpDialogEl) return;
		return trapDialogFocus(helpDialogEl, dismissHelp);
	});

	$effect(() => {
		if (!browser || !blankCanvasOpen || !blankDialogEl) return;
		return trapDialogFocus(blankDialogEl, () => {
			blankCanvasOpen = false;
		});
	});

	$effect(() => {
		if (!helpOpen) {
			typedWelcome = '';
			welcomeDone = false;
			return;
		}

		const reduced =
			browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
		if (reduced) {
			typedWelcome = WELCOME_MESSAGE;
			welcomeDone = true;
			return;
		}

		typedWelcome = '';
		welcomeDone = false;
		let idx = 0;
		const timer = setInterval(() => {
			idx += 1;
			typedWelcome = WELCOME_MESSAGE.slice(0, idx);
			if (idx >= WELCOME_MESSAGE.length) {
				clearInterval(timer);
				setTimeout(() => {
					welcomeDone = true;
				}, 180);
			}
		}, 42);

		return () => clearInterval(timer);
	});

	const DOODLE_COLORS = ['#fab304', '#d64531', '#2b5da8', '#3a6b4c', '#26221e'];

	function initDoodleCanvas(canvas: HTMLCanvasElement) {
		const ctx = canvas.getContext('2d');
		if (!ctx) return;
		ctx.fillStyle = '#f2ece1';
		ctx.fillRect(0, 0, canvas.width, canvas.height);
		ctx.fillStyle = 'rgba(170, 155, 134, 0.14)';
		for (let x = 0; x < canvas.width; x += 5) ctx.fillRect(x, 0, 1, canvas.height);
		for (let y = 0; y < canvas.height; y += 5) ctx.fillRect(0, y, canvas.width, 1);
	}

	$effect(() => {
		if (blankCanvasOpen && doodleCanvasEl) {
			initDoodleCanvas(doodleCanvasEl);
		}
	});

	function getDoodlePoint(e: PointerEvent) {
		if (!doodleCanvasEl) return { x: 0, y: 0 };
		const rect = doodleCanvasEl.getBoundingClientRect();
		return {
			x: ((e.clientX - rect.left) / rect.width) * doodleCanvasEl.width,
			y: ((e.clientY - rect.top) / rect.height) * doodleCanvasEl.height
		};
	}

	function handleDoodleDown(e: PointerEvent) {
		if (!doodleCanvasEl) return;
		isDoodling = true;
		doodleCanvasEl.setPointerCapture(e.pointerId);
		const ctx = doodleCanvasEl.getContext('2d');
		if (!ctx) return;
		const { x, y } = getDoodlePoint(e);
		ctx.beginPath();
		ctx.moveTo(x, y);
		ctx.lineCap = 'round';
		ctx.lineJoin = 'round';
		ctx.strokeStyle = doodleColor;
		ctx.lineWidth = 7;
		ctx.lineTo(x + 0.1, y + 0.1);
		ctx.stroke();
	}

	function handleDoodleMove(e: PointerEvent) {
		if (!isDoodling || !doodleCanvasEl) return;
		const ctx = doodleCanvasEl.getContext('2d');
		if (!ctx) return;
		const { x, y } = getDoodlePoint(e);
		ctx.lineTo(x, y);
		ctx.stroke();
	}

	function handleDoodleUp(e: PointerEvent) {
		if (!isDoodling || !doodleCanvasEl) return;
		isDoodling = false;
		if (doodleCanvasEl.hasPointerCapture(e.pointerId)) {
			doodleCanvasEl.releasePointerCapture(e.pointerId);
		}
	}

	function clearDoodle() {
		if (doodleCanvasEl) initDoodleCanvas(doodleCanvasEl);
	}
	let cursorPillVisible = $state(false);
	let cursorPillX = $state(0);
	let cursorPillY = $state(0);
	let isSmallScreen = $state(false);

	const hasOverflowArtworks = $derived(artworks.length > MAX_STUDIO_ARTWORKS);
	const viewAllInGalleryLabel = $derived(
		i18n.t.gallery.viewAllInGallery.replace('{count}', String(artworks.length))
	);
	let stepBackFn: (() => void) | null = null;
	let openFocusedFn: (() => void) | null = null;
	let focusByIdFn: ((id: string) => void) | null = null;
	let clearPressedKeysFn: (() => void) | null = null;
	let syncRenderLoopFn: (() => void) | null = null;

	$effect(() => {
		const dialogCovering = helpOpen || blankCanvasOpen;
		if (dialogCovering) {
			clearPressedKeysFn?.();
		}
		syncRenderLoopFn?.();
	});

	// Play cozy studio lofi while in Home Studio mode and fade out when leaving
	$effect(() => {
		studioLofi.enterStudio();
		return () => {
			studioLofi.leaveStudio();
		};
	});

	function dismissHelp() {
		helpOpen = false;
		if (browser) {
			try {
				sessionStorage.setItem(HELP_SEEN_KEY, '1');
			} catch {
				// Ignore storage errors
			}
		}
	}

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
			setTimeout(() => {
				artworkTransition.markWaitingTarget();
				goto(`/artworks/${art.slug}`);
			}, 145);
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
		let partialScene: ThreeTypes.Scene | null = null;
		let partialRenderer: ThreeTypes.WebGLRenderer | null = null;
		let partialRafId = 0;
		let partialLoaderTimer: ReturnType<typeof setTimeout> | null = null;
		let partialSafetyTimer: ReturnType<typeof setTimeout> | null = null;

		const disposePartial = () => {
			if (partialRafId) {
				cancelAnimationFrame(partialRafId);
				partialRafId = 0;
			}
			if (partialLoaderTimer) {
				clearTimeout(partialLoaderTimer);
				partialLoaderTimer = null;
			}
			if (partialSafetyTimer) {
				clearTimeout(partialSafetyTimer);
				partialSafetyTimer = null;
			}
			if (partialScene) {
				partialScene.traverse((obj) => {
					const mesh = obj as ThreeTypes.Mesh;
					if (mesh.geometry) mesh.geometry.dispose();
					if (mesh.material) {
						const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
						for (const m of mats) {
							const std = m as ThreeTypes.MeshStandardMaterial;
							if (std.map) std.map.dispose();
							m.dispose();
						}
					}
				});
				partialScene = null;
			}
			if (partialRenderer) {
				partialRenderer.dispose();
				if (partialRenderer.domElement.parentNode === container) {
					container.removeChild(partialRenderer.domElement);
				}
				partialRenderer = null;
			}
		};

		(async () => {
			try {
				const THREE = await import('three');
				if (disposed || !container) return;

				const width = container.clientWidth || window.innerWidth;
				const height = container.clientHeight || window.innerHeight;
				isSmallScreen = width < 768;

				let requestRender = () => {};
				const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');
				let prefersReducedMotion = reducedMq.matches;
				const handleReducedMotionChange = (e: MediaQueryListEvent) => {
					prefersReducedMotion = e.matches;
					if (prefersReducedMotion) {
						ringAge = 1;
						ringMat.opacity = 0;
					}
					requestRender();
				};
				reducedMq.addEventListener('change', handleReducedMotionChange);

				const scene = new THREE.Scene();
				partialScene = scene;
				scene.background = new THREE.Color(0xc5ced4);
				scene.fog = new THREE.FogExp2(0xc9d0d4, 0.016);

				const fov = width < 768 ? 62 : 52;
				const camera = new THREE.PerspectiveCamera(fov, width / height, 0.08, 65);
				camera.rotation.order = 'YXZ';

				const renderer = new THREE.WebGLRenderer({
					antialias: true,
					powerPreference: 'high-performance'
				});
				partialRenderer = renderer;
				const maxDpr = width < 768 ? 1.5 : 2;
				renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
				renderer.setSize(width, height);
				renderer.toneMapping = THREE.ACESFilmicToneMapping;
				renderer.toneMappingExposure = 0.84;
				renderer.outputColorSpace = THREE.SRGBColorSpace;
				renderer.domElement.setAttribute('aria-hidden', 'true');
				container.appendChild(renderer.domElement);

				const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

				// Build room, lived-in artist props, and organic artwork placements
				const { group: roomGroup, floorMesh, balconyTarget, updateEnvironment } = buildStudioRoom(
					THREE,
					maxAniso
				);
				scene.add(roomGroup);

				const { group: propsGroup, obstacles, blankCanvasMesh, updateProps } = buildStudioProps(THREE);
				scene.add(propsGroup);

				const incomingReturn =
					artworkTransition.active?.direction === 'to-hall' ? artworkTransition.active : null;
				const restoreId = incomingReturn?.artworkId ?? galleryView.lastArtworkId;

				const {
					group: artworksGroup,
					slots,
					raycastTargets,
					materialsByArtworkId
				} = buildStudioArtworks(THREE, currentArtworks, restoreId);
				scene.add(artworksGroup);

				// Subtle golden floor ripple ring for tap-to-walk feedback
				const ringMat = new THREE.MeshBasicMaterial({
					color: 0xfab304,
					transparent: true,
					opacity: 0,
					side: THREE.DoubleSide,
					depthWrite: false
				});
				const walkRing = new THREE.Mesh(new THREE.RingGeometry(0.11, 0.16, 28), ringMat);
				walkRing.rotation.x = -Math.PI / 2;
				walkRing.position.y = 0.012;
				scene.add(walkRing);
				let ringAge = 1;

				// Navigation & Focus State
				const nav: NavState = createInitialNavState();
				let focusedSlot: StudioArtworkSlot | null = null;
				let preFocusNav: { x: number; y: number; z: number; yaw: number; pitch: number } | null = null;

				// Restore last viewed artwork position when returning from detail page
				if (restoreId) {
					const matched = slots.find((s) => s.artwork.id === restoreId);
					if (matched) {
						const pose = computeFocusPose(matched, camera.fov, width / height);
						nav.x = nav.targetX = pose.x;
						nav.y = nav.targetY = pose.y;
						nav.z = nav.targetZ = pose.z;
						nav.yaw = nav.targetYaw = pose.yaw;
						nav.pitch = nav.targetPitch = pose.pitch;
						if (incomingReturn) {
							focusedSlot = matched;
							focusedArtwork = matched.artwork;
							preFocusNav = {
								x: 0.2,
								y: EYE_HEIGHT,
								z: 2.35,
								yaw: pose.yaw,
								pitch: -0.04
							};
						}
					}
				}

				const syncCamera = () => {
					camera.position.set(nav.x, nav.y, nav.z);
					camera.rotation.set(nav.pitch, nav.yaw, 0, 'YXZ');
				};
				syncCamera();

				// Project a 3D painting's corners to a 2D viewport rect for seamless flyer transitions
				const projectSlotRect = (slot: StudioArtworkSlot): FlyerRect | null => {
					const canvasRect = renderer.domElement.getBoundingClientRect();
					if (canvasRect.width < 10 || canvasRect.height < 10) return null;

					camera.updateMatrixWorld(true);
					slot.mesh.updateMatrixWorld(true);
					const hw = slot.pw / 2;
					const hh = slot.ph / 2;
					const corners = [
						new THREE.Vector3(-hw, -hh, 0),
						new THREE.Vector3(hw, -hh, 0),
						new THREE.Vector3(hw, hh, 0),
						new THREE.Vector3(-hw, hh, 0)
					];

					let minX = Infinity;
					let maxX = -Infinity;
					let minY = Infinity;
					let maxY = -Infinity;

					for (const c of corners) {
						c.applyMatrix4(slot.mesh.matrixWorld);
						c.project(camera);
						const sx = canvasRect.left + ((c.x + 1) / 2) * canvasRect.width;
						const sy = canvasRect.top + ((1 - c.y) / 2) * canvasRect.height;
						minX = Math.min(minX, sx);
						maxX = Math.max(maxX, sx);
						minY = Math.min(minY, sy);
						maxY = Math.max(maxY, sy);
					}

					const w = maxX - minX;
					const h = maxY - minY;
					if (!Number.isFinite(w) || !Number.isFinite(h) || w < 12 || h < 12) return null;
					return { left: minX, top: minY, width: w, height: h };
				};

				const fullResManager = createFullResTextureManager(THREE, maxAniso, () => requestRender());

				const focusOnSlot = (slot: StudioArtworkSlot) => {
					if (!focusedSlot) {
						preFocusNav = {
							x: nav.targetX,
							y: EYE_HEIGHT,
							z: nav.targetZ,
							yaw: nav.targetYaw,
							pitch: nav.targetPitch
						};
					}
					focusedSlot = slot;
					focusedArtwork = slot.artwork;
					galleryView.setLastArtworkId(slot.artwork.id);

					const pose = computeFocusPose(slot, camera.fov, camera.aspect);
					nav.targetX = pose.x;
					nav.targetY = pose.y;
					nav.targetZ = pose.z;
					nav.targetYaw = pose.yaw;
					nav.targetPitch = pose.pitch;
					requestRender();

					const coverUrl = slot.artwork.images?.[0]?.url;
					const mat = materialsByArtworkId.get(slot.artwork.id);
					if (coverUrl && mat) {
						fullResManager.upgrade(slot.artwork.id, coverUrl, mat);
					}
				};

				const exitFocus = () => {
					if (!focusedSlot && !peekingBalcony) return;
					focusedSlot = null;
					focusedArtwork = null;
					peekingBalcony = false;
					cursorPillVisible = false;
					fullResManager.release();
					if (preFocusNav) {
						nav.targetX = preFocusNav.x;
						nav.targetY = EYE_HEIGHT;
						nav.targetZ = preFocusNav.z;
						nav.targetPitch = Math.max(-0.18, Math.min(0.14, preFocusNav.pitch));
						preFocusNav = null;
					} else {
						nav.targetY = EYE_HEIGHT;
						nav.targetPitch = -0.04;
					}
					requestRender();
				};

				const peekBalcony = () => {
					if (!focusedSlot && !peekingBalcony) {
						preFocusNav = {
							x: nav.targetX,
							y: EYE_HEIGHT,
							z: nav.targetZ,
							yaw: nav.targetYaw,
							pitch: nav.targetPitch
						};
					}
					focusedSlot = null;
					focusedArtwork = null;
					fullResManager.release();
					peekingBalcony = true;
					nav.targetX = 0;
					nav.targetY = 1.62;
					nav.targetZ = -3.62;
					nav.targetYaw = 0;
					nav.targetPitch = -0.22;
					requestRender();
				};

				stepBackFn = exitFocus;
				openFocusedFn = () => {
					if (!focusedSlot) return;
					const rect = projectSlotRect(focusedSlot);
					openArtworkDetail(focusedSlot.artwork, rect);
				};
				focusByIdFn = (id: string) => {
					const matched = slots.find((s) => s.artwork.id === id);
					if (matched) focusOnSlot(matched);
				};

				// Progressive downscaled artwork texture loading (returning artwork loaded FIRST)
				const walkMaxDim = isSmallScreen ? 768 : 1024;
				const orderedSlots = [...slots].sort((a, b) => {
					if (restoreId && a.artwork.id === restoreId) return -1;
					if (restoreId && b.artwork.id === restoreId) return 1;
					return 0;
				});
				const uniqueUrls = new Map<string, string>();
				for (const slot of orderedSlots) {
					const url = slot.artwork.images?.[0]?.url;
					if (url) uniqueUrls.set(slot.artwork.id, url);
				}

				totalTextures = uniqueUrls.size;
				loadedTextures = 0;
				let revealed = false;
				let returningTextureLoaded = !incomingReturn || !restoreId || !uniqueUrls.has(restoreId);

				const revealScene = () => {
					if (revealed || disposed) return;
					revealed = true;
					showLoader = false;
					veilHidden = true;
					sceneReady = true;
					onReady?.();

					// Land returning flyer right onto the 3D canvas
					if (incomingReturn && focusedSlot) {
						const targetRect = projectSlotRect(focusedSlot);
						if (targetRect) {
							artworkTransition.landAt(targetRect);
						} else {
							artworkTransition.completeFlight();
						}
					}

					// Show first-visit instructions once per session (unless returning from detail)
					if (!incomingReturn && browser) {
						try {
							if (!sessionStorage.getItem(HELP_SEEN_KEY)) {
								helpOpen = true;
							}
						} catch {
							// Ignore storage errors
						}
					}
				};

				const loaderDelayTimer = setTimeout(() => {
					if (!revealed && !disposed) showLoader = true;
				}, 320);
				partialLoaderTimer = loaderDelayTimer;

				const safetyRevealTimer = setTimeout(revealScene, 2200);
				partialSafetyTimer = safetyRevealTimer;

				if (uniqueUrls.size === 0) {
					revealScene();
				} else {
					const revealThreshold = Math.min(uniqueUrls.size, 4);
					const onTexDone = (artId: string) => {
						loadedTextures += 1;
						if (restoreId && artId === restoreId) {
							returningTextureLoaded = true;
						}
						if (
							returningTextureLoaded &&
							(loadedTextures >= revealThreshold || loadedTextures >= uniqueUrls.size)
						) {
							revealScene();
						}
					};

					for (const [artId, url] of uniqueUrls.entries()) {
						loadArtworkTexture(THREE, url, { maxDimension: walkMaxDim, anisotropy: maxAniso })
							.then(({ texture: tex, naturalWidth, naturalHeight }) => {
								if (disposed) {
									tex.dispose();
									return;
								}
								const mat = materialsByArtworkId.get(artId);
								if (mat) {
									mat.map = tex;
									// Warm muted multiplier so paintings sit naturally inside the dim lamp-lit studio
									mat.color.setHex(0xded6ca);
									mat.needsUpdate = true;
								}
								const slot = slots.find((s) => s.artwork.id === artId);
								if (slot) {
									const stored = slot.artwork.images?.[0];
									const missingStored = !hasStoredImageDimensions(stored?.width, stored?.height);
									const trueRatio = naturalWidth / naturalHeight;
									const currentRatio = slot.pw / Math.max(0.001, slot.ph);
									if (missingStored || Math.abs(currentRatio - trueRatio) / trueRatio > 0.01) {
										slot.resizeToDimensions(naturalWidth, naturalHeight);
										if (focusedSlot && focusedSlot.artwork.id === artId) {
											const pose = computeFocusPose(slot, camera.fov, camera.aspect);
											nav.targetX = pose.x;
											nav.targetY = pose.y;
											nav.targetZ = pose.z;
											nav.targetYaw = pose.yaw;
											nav.targetPitch = pose.pitch;
										}
									}
								}
								// If already focused on this artwork (e.g. returning from detail), upgrade to full-res
								if (focusedSlot && focusedSlot.artwork.id === artId && mat) {
									fullResManager.upgrade(artId, url, mat);
								}
								requestRender();
								onTexDone(artId);
							})
							.catch(() => {
								onTexDone(artId);
							});
					}
				}

				// Raycasting & Pointer Interactions
				const raycaster = new THREE.Raycaster();
				const pointerNdc = new THREE.Vector2();
				const pressedKeys = new Set<string>();

				let dragging = false;
				let activePointerId: number | null = null;
				let lastPointerX = 0;
				let lastPointerY = 0;
				let movedDistance = 0;

				const setNdc = (clientX: number, clientY: number) => {
					const rect = renderer.domElement.getBoundingClientRect();
					pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
					pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
				};

				const handlePointerDown = (e: PointerEvent) => {
					if (helpOpen || blankCanvasOpen) return;
					if (!e.isPrimary || activePointerId !== null) return;
					if (e.pointerType === 'mouse' && e.button !== 0) return;
					dragging = true;
					activePointerId = e.pointerId;
					isDragging = true;
					lastPointerX = e.clientX;
					lastPointerY = e.clientY;
					movedDistance = 0;
					renderer.domElement.setPointerCapture(e.pointerId);
				};

				const handlePointerMove = (e: PointerEvent) => {
					if (helpOpen || blankCanvasOpen) return;

					if (dragging) {
						if (e.pointerId !== activePointerId) return;
						const dx = e.clientX - lastPointerX;
						const dy = e.clientY - lastPointerY;
						lastPointerX = e.clientX;
						lastPointerY = e.clientY;
						movedDistance += Math.hypot(dx, dy);

						// Exit focus smoothly if user starts looking around, gliding to nearest free standing spot
						if (focusedSlot && movedDistance > 16) {
							focusedSlot = null;
							focusedArtwork = null;
							preFocusNav = null;
							const freePos = resolveStudioCollision(nav.targetX, nav.targetZ, obstacles);
							nav.targetX = freePos.x;
							nav.targetZ = freePos.z;
							nav.targetY = EYE_HEIGHT;
							cursorPillVisible = false;
							fullResManager.release();
						}

						const sensitivity = e.pointerType === 'touch' ? 0.0046 : 0.0032;
						nav.targetYaw += dx * sensitivity;
						nav.targetPitch = Math.max(
							MIN_PITCH,
							Math.min(MAX_PITCH, nav.targetPitch + dy * sensitivity)
						);
						requestRender();
						return;
					}

					// Desktop hover cursor & pill feedback
					if (e.pointerType === 'mouse' && !isSmallScreen) {
						setNdc(e.clientX, e.clientY);
						raycaster.setFromCamera(pointerNdc, camera);
						const hits = raycaster.intersectObjects(
							[...raycastTargets, blankCanvasMesh, balconyTarget],
							false
						);
						const firstObj = hits[0]?.object ?? null;
						const hitSlot = (firstObj?.userData.slot as StudioArtworkSlot | undefined) ?? null;
						isHoveringPrint = Boolean(firstObj);
						if (focusedSlot && hitSlot && hitSlot.artwork.id === focusedSlot.artwork.id) {
							cursorPillVisible = true;
							cursorPillX = e.clientX;
							cursorPillY = e.clientY;
						} else {
							cursorPillVisible = false;
						}
					}
				};

				const handlePointerCancel = (e: PointerEvent) => {
					if (!dragging || e.pointerId !== activePointerId) return;
					dragging = false;
					activePointerId = null;
					isDragging = false;
					movedDistance = 0;
					if (renderer.domElement.hasPointerCapture(e.pointerId)) {
						renderer.domElement.releasePointerCapture(e.pointerId);
					}
				};

				const handlePointerUp = (e: PointerEvent) => {
					if (!dragging || e.pointerId !== activePointerId) return;
					dragging = false;
					activePointerId = null;
					isDragging = false;
					if (renderer.domElement.hasPointerCapture(e.pointerId)) {
						renderer.domElement.releasePointerCapture(e.pointerId);
					}

					// Treat short press (< 10px drag) as tap/click
					if (movedDistance < 10) {
						setNdc(e.clientX, e.clientY);
						raycaster.setFromCamera(pointerNdc, camera);

						// 1. Check if user tapped a painting
						const artHits = raycaster.intersectObjects(raycastTargets, false);
						const hitSlot = (artHits[0]?.object.userData.slot as StudioArtworkSlot | undefined) ?? null;

						if (hitSlot) {
							if (focusedSlot && focusedSlot.artwork.id === hitSlot.artwork.id) {
								const rect = projectSlotRect(hitSlot);
								openArtworkDetail(hitSlot.artwork, rect);
							} else {
								focusOnSlot(hitSlot);
							}
							return;
						}

						// 1b. Check if user tapped the unpainted Blank Canvas
						const blankHits = raycaster.intersectObject(blankCanvasMesh, false);
						if (blankHits.length > 0) {
							blankCanvasOpen = true;
							return;
						}

						// 1c. Check if user tapped the open window for Interactive Balcony Peek
						const balconyHits = raycaster.intersectObject(balconyTarget, false);
						if (balconyHits.length > 0 && !peekingBalcony) {
							peekBalcony();
							return;
						}

						// 2. If currently zoomed into a painting or peeking balcony, tapping away steps back
						if (focusedSlot || peekingBalcony) {
							exitFocus();
							return;
						}

						// 3. Tap floor -> walk to tapped floor spot; tap empty space -> step forward
						const floorHits = raycaster.intersectObject(floorMesh, false);
						if (floorHits.length > 0 && floorHits[0].distance < 8.5) {
							const pt = floorHits[0].point;
							const resolved = resolveStudioCollision(pt.x, pt.z, obstacles);
							nav.targetX = resolved.x;
							nav.targetZ = resolved.z;
							nav.targetY = EYE_HEIGHT;
							walkRing.position.set(resolved.x, 0.012, resolved.z);
							ringAge = 0;
						} else {
							stepForward(nav, 1.35, obstacles);
						}
						requestRender();
					}
				};

				const handleWheel = (e: WheelEvent) => {
					if (helpOpen || blankCanvasOpen) return;
					e.preventDefault();
					if (focusedSlot || peekingBalcony) {
						exitFocus();
					}
					const delta = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
					// Scroll up / wheel forward moves forward in look direction
					const step = Math.max(-0.9, Math.min(0.9, -delta * 0.0045));
					stepForward(nav, step, obstacles);
					requestRender();
				};

				const WALK_CODES = new Set([
					'KeyW',
					'KeyA',
					'KeyS',
					'KeyD',
					'ArrowUp',
					'ArrowDown',
					'ArrowLeft',
					'ArrowRight'
				]);

				const clearPressedKeys = () => {
					pressedKeys.clear();
				};
				clearPressedKeysFn = clearPressedKeys;

				const handleVisibilityChange = () => {
					if (document.hidden) {
						clearPressedKeys();
					}
				};

				const handleKeyDown = (e: KeyboardEvent) => {
					if (e.key === 'Escape') {
						if (blankCanvasOpen) {
							blankCanvasOpen = false;
						} else if (helpOpen) {
							dismissHelp();
						} else if (focusedSlot || peekingBalcony) {
							exitFocus();
						}
						return;
					}
					if (helpOpen || blankCanvasOpen) return;
					if (e.ctrlKey || e.altKey || e.metaKey) return;
					if (isInteractiveTarget(e.target)) return;

					if (WALK_CODES.has(e.code)) {
						if (focusedSlot || peekingBalcony) exitFocus();
						pressedKeys.add(e.code);
						requestRender();
					}
				};

				const handleKeyUp = (e: KeyboardEvent) => {
					pressedKeys.delete(e.code);
				};

				const handleResize = () => {
					if (!container || disposed) return;
					const w = container.clientWidth || window.innerWidth;
					const h = container.clientHeight || window.innerHeight;
					isSmallScreen = w < 768;
					camera.fov = w < 768 ? 62 : 52;
					camera.aspect = w / h;
					camera.updateProjectionMatrix();
					renderer.setSize(w, h);
					requestRender();
				};

				renderer.domElement.addEventListener('pointerdown', handlePointerDown);
				renderer.domElement.addEventListener('pointermove', handlePointerMove);
				renderer.domElement.addEventListener('pointerup', handlePointerUp);
				renderer.domElement.addEventListener('pointercancel', handlePointerCancel);
				renderer.domElement.addEventListener('wheel', handleWheel, { passive: false });
				window.addEventListener('keydown', handleKeyDown);
				window.addEventListener('keyup', handleKeyUp);
				window.addEventListener('blur', clearPressedKeys);
				document.addEventListener('visibilitychange', handleVisibilityChange);
				window.addEventListener('resize', handleResize);

				// Render Loop (pauses while dialogs cover the room; renders on-demand under reduced motion)
				let rafId = 0;
				const startTime = performance.now();
				let prevTime = 0;
				const isDialogCovering = () => helpOpen || blankCanvasOpen;

				const animate = (now: number) => {
					rafId = 0;
					partialRafId = 0;
					if (disposed || isDialogCovering()) {
						prevTime = 0;
						return;
					}

					const dt = prevTime > 0 ? Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000)) : 1 / 60;
					prevTime = now;
					const elapsedSec = (now - startTime) / 1000;
					if (!prefersReducedMotion) {
						updateEnvironment(elapsedSec);
						updateProps(elapsedSec, dt);
					}

					// Continuous keyboard walking
					const walkSpeed = 2.6 * dt;
					if (pressedKeys.has('KeyW') || pressedKeys.has('ArrowUp')) {
						stepForward(nav, walkSpeed, obstacles);
					}
					if (pressedKeys.has('KeyS') || pressedKeys.has('ArrowDown')) {
						stepForward(nav, -walkSpeed, obstacles);
					}
					if (pressedKeys.has('KeyD') || pressedKeys.has('ArrowRight')) {
						stepStrafe(nav, walkSpeed, obstacles);
					}
					if (pressedKeys.has('KeyA') || pressedKeys.has('ArrowLeft')) {
						stepStrafe(nav, -walkSpeed, obstacles);
					}

					if (prefersReducedMotion) {
						nav.x = nav.targetX;
						nav.y = nav.targetY;
						nav.z = nav.targetZ;
						nav.yaw = nav.targetYaw;
						nav.pitch = nav.targetPitch;
						if (ringMat.opacity > 0) {
							ringAge = 1;
							ringMat.opacity = 0;
						}
					} else {
						// Smooth exponential camera damping
						const posAlpha = 1 - Math.exp(-7.5 * dt);
						const rotAlpha = 1 - Math.exp(-10.5 * dt);

						nav.x += (nav.targetX - nav.x) * posAlpha;
						nav.y += (nav.targetY - nav.y) * posAlpha;
						nav.z += (nav.targetZ - nav.z) * posAlpha;
						nav.yaw = lerpAngle(nav.yaw, nav.targetYaw, rotAlpha);
						nav.pitch += (nav.targetPitch - nav.pitch) * rotAlpha;

						// Animate floor tap ripple ring
						if (ringAge < 1) {
							ringAge = Math.min(1, ringAge + dt * 1.9);
							const scale = 0.7 + ringAge * 1.5;
							walkRing.scale.set(scale, scale, 1);
							ringMat.opacity = (1 - ringAge) * 0.65;
						} else if (ringMat.opacity > 0) {
							ringMat.opacity = 0;
						}
					}

					syncCamera();
					renderer.render(scene, camera);

					if (!disposed && !isDialogCovering() && (!prefersReducedMotion || pressedKeys.size > 0)) {
						rafId = requestAnimationFrame(animate);
						partialRafId = rafId;
					} else {
						prevTime = 0;
					}
				};

				requestRender = () => {
					if (disposed || isDialogCovering() || rafId) return;
					prevTime = 0;
					rafId = requestAnimationFrame(animate);
					partialRafId = rafId;
				};

				syncRenderLoopFn = () => {
					if (isDialogCovering()) {
						if (rafId) {
							cancelAnimationFrame(rafId);
							rafId = 0;
							partialRafId = 0;
							prevTime = 0;
						}
					} else {
						requestRender();
					}
				};

				syncCamera();
				renderer.render(scene, camera);
				requestRender();

				cleanupScene = () => {
					cancelAnimationFrame(rafId);
					clearTimeout(loaderDelayTimer);
					clearTimeout(safetyRevealTimer);
					renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
					renderer.domElement.removeEventListener('pointermove', handlePointerMove);
					renderer.domElement.removeEventListener('pointerup', handlePointerUp);
					renderer.domElement.removeEventListener('pointercancel', handlePointerCancel);
					renderer.domElement.removeEventListener('wheel', handleWheel);
					window.removeEventListener('keydown', handleKeyDown);
					window.removeEventListener('keyup', handleKeyUp);
					window.removeEventListener('blur', clearPressedKeys);
					document.removeEventListener('visibilitychange', handleVisibilityChange);
					window.removeEventListener('resize', handleResize);
					reducedMq.removeEventListener('change', handleReducedMotionChange);

					fullResManager.dispose();

					stepBackFn = null;
					openFocusedFn = null;
					focusByIdFn = null;
					clearPressedKeysFn = null;
					syncRenderLoopFn = null;

					scene.traverse((obj) => {
						const mesh = obj as ThreeTypes.Mesh;
						if (mesh.geometry) mesh.geometry.dispose();
						if (mesh.material) {
							const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
							for (const m of mats) {
								const std = m as ThreeTypes.MeshStandardMaterial;
								if (std.map) std.map.dispose();
								m.dispose();
							}
						}
					});

					renderer.dispose();
					if (renderer.domElement.parentNode === container) {
						container.removeChild(renderer.domElement);
					}
					partialScene = null;
					partialRenderer = null;
					partialRafId = 0;
					partialLoaderTimer = null;
					partialSafetyTimer = null;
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
					onSwitchMode('grid');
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
		'studio-stage',
		isDragging && 'studio-stage--dragging',
		isHoveringPrint && 'studio-stage--pointer'
	]}
>
	<div class="studio-canvas" bind:this={mountEl} aria-hidden="true"></div>

	<!-- Keyboard & screen-reader accessible artwork directory -->
	<nav class="sr-only-artworks" aria-label={i18n.t.gallery.artworksNavLabel}>
		<ul>
			{#each displayedArtworks as art (art.id)}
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

	<!-- Warm entrance veil while textures initialize -->
	<div class={['studio-veil', veilHidden && 'studio-veil--hidden']} aria-hidden={veilHidden}>
		{#if showLoader}
			<div class="studio-loader">
				<span class="studio-loader__label">{i18n.t.gallery.openingStudio}</span>
				<div class="studio-loader__track">
					<div
						class="studio-loader__fill"
						style:width="{totalTextures > 0 ? Math.max(10, Math.round((loadedTextures / totalTextures) * 100)) : 25}%"
					></div>
				</div>
			</div>
		{/if}
	</div>

	<!-- Glassmorphism HUD -->
	<div class={['studio-hud', sceneReady && 'studio-hud--ready']}>
		<!-- Top-Center Lofi Music Pill -->
		<button
			type="button"
			data-lofi-toggle
			class={['studio-lofi-btn', studioLofi.isPlaying && 'studio-lofi-btn--playing']}
			aria-label={studioLofi.isPlaying ? i18n.t.gallery.lofiPause : i18n.t.gallery.lofiPlay}
			aria-pressed={studioLofi.isPlaying}
			onclick={() => studioLofi.toggle()}
		>
			{#if studioLofi.isPlaying}
				<Pause size={13} weight="fill" />
				<span class="lofi-eq" aria-hidden="true">
					<span></span>
					<span></span>
					<span></span>
				</span>
				<span>{i18n.t.gallery.lofiPlaying}</span>
			{:else}
				<Play size={13} weight="fill" />
				<span>{i18n.t.gallery.lofiPlay}</span>
			{/if}
		</button>

		<!-- Top-Right Instructions Help Button -->
		<button
			type="button"
			class="hud-help-btn"
			aria-label={i18n.t.gallery.studioHelpTitle}
			title={i18n.t.gallery.studioHelpTitle}
			onclick={() => (helpOpen = true)}
		>
			<Question size={17} weight="bold" />
		</button>

		<!-- Focused Painting or Balcony Peek Quick Action Bar -->
		{#if focusedArtwork}
			<div class="focus-bar">
				<button
					type="button"
					class="focus-btn focus-btn--primary"
					onclick={() => {
						if (openFocusedFn) openFocusedFn();
						else if (focusedArtwork) openArtworkDetail(focusedArtwork);
					}}
				>
					<span>{i18n.t.gallery.viewArtwork}</span>
					<ArrowUpRight size={15} weight="bold" />
				</button>
				<button type="button" class="focus-btn focus-btn--glass" onclick={() => stepBackFn?.()}>
					{i18n.t.gallery.stepBack}
				</button>
			</div>
		{:else if peekingBalcony}
			<div class="focus-bar">
				<span class="focus-label">{i18n.t.gallery.balconyViewLabel}</span>
				<button type="button" class="focus-btn focus-btn--glass" onclick={() => stepBackFn?.()}>
					{i18n.t.gallery.stepBack}
				</button>
			</div>
		{/if}

		<!-- Bottom Left Studio Caption (Desktop) -->
		<div class="studio-caption">
			<span class="studio-caption__kicker">{i18n.t.gallery.studioKicker}</span>
			<div class="studio-caption__row">
				<h1 class={[i18n.locale === 'my' && 'studio-caption__title--my']}>{i18n.t.studioName}</h1>
				<span class="studio-caption__count">{artworks.length} {i18n.t.gallery.artworksCount}</span>
			</div>
		</div>

		<!-- Bottom Right 3-Mode View Switcher (+ Overflow Gallery Link when > 18 artworks) -->
		<div class={['studio-controls-right', (focusedArtwork || peekingBalcony) && 'studio-mobile-hidden']}>
			{#if hasOverflowArtworks && showHallOption}
				<button
					type="button"
					class="studio-overflow-btn"
					onclick={() => onSwitchMode('hall')}
				>
					<span>{viewAllInGalleryLabel}</span>
					<ArrowUpRight size={13} weight="bold" />
				</button>
			{/if}
			<div class="view-toggle" role="group" aria-label="Gallery view mode">
				<button
					type="button"
					class="view-toggle__btn view-toggle__btn--active"
					aria-pressed="true"
					aria-label={i18n.t.gallery.viewStudio}
					title={i18n.t.gallery.viewStudio}
				>
					<HouseLine size={16} weight="bold" />
					<span>{i18n.t.gallery.viewStudio}</span>
				</button>
				{#if showHallOption}
					<button
						type="button"
						class="view-toggle__btn"
						aria-pressed="false"
						aria-label={i18n.t.gallery.viewHall}
						title={i18n.t.gallery.viewHall}
						onclick={() => onSwitchMode('hall')}
					>
						<Cube size={16} weight="bold" />
						<span>{i18n.t.gallery.viewHall}</span>
					</button>
				{/if}
				<button
					type="button"
					class="view-toggle__btn"
					aria-pressed="false"
					aria-label={i18n.t.gallery.viewGrid}
					title={i18n.t.gallery.viewGrid}
					onclick={() => onSwitchMode('grid')}
				>
					<SquaresFour size={16} weight="bold" />
					<span>{i18n.t.gallery.viewGrid}</span>
				</button>
			</div>
		</div>
	</div>

	<!-- First-visit / On-demand Studio Navigation Instructions Overlay -->
	{#if helpOpen}
		<div class="help-backdrop" role="dialog" aria-modal="true" aria-label={i18n.t.gallery.studioHelpTitle}>
			<div class="help-card" bind:this={helpDialogEl} tabindex="-1">
				<div class="help-card__head">
					<BrandLogo variant="gold" showWordmark={false} size="md" />
					<button type="button" class="help-close" aria-label={i18n.t.gallery.closeDialog} onclick={dismissHelp}>
						<X size={18} weight="bold" />
					</button>
				</div>

				<p class="help-welcome" aria-live="polite">
					<span>{typedWelcome}</span>{#if !welcomeDone}<span class="help-cursor" aria-hidden="true"></span>{/if}
				</p>

				<div class={['help-section', welcomeDone && 'help-section--visible']}>
					<h2 class="help-section__title">{i18n.t.gallery.studioHelpTitle}</h2>

					<div class="help-grid">
						<div class="help-item help-stagger-1">
							<span class="help-item__badge">360°</span>
							<strong>{i18n.t.gallery.studioHelpLookTitle}</strong>
							<p>{i18n.t.gallery.studioHelpLookDesc}</p>
						</div>
						<div class="help-item help-stagger-2">
							<span class="help-item__badge">↗</span>
							<strong>{i18n.t.gallery.studioHelpWalkTitle}</strong>
							<p>{i18n.t.gallery.studioHelpWalkDesc}</p>
						</div>
						<div class="help-item help-stagger-3">
							<span class="help-item__badge">⊕</span>
							<strong>{i18n.t.gallery.studioHelpZoomTitle}</strong>
							<p>{i18n.t.gallery.studioHelpZoomDesc}</p>
						</div>
					</div>
				</div>

				<button
					type="button"
					class={['help-cta', welcomeDone && 'help-cta--visible']}
					onclick={dismissHelp}
				>
					{i18n.t.gallery.studioHelpStart}
				</button>
			</div>
		</div>
	{/if}

	<!-- Interactive Unpainted Blank Canvas Modal -->
	{#if blankCanvasOpen}
		<div class="help-backdrop" role="dialog" aria-modal="true" aria-label={i18n.t.gallery.blankCanvasTitle}>
			<div class="help-card blank-card" bind:this={blankDialogEl} tabindex="-1">
				<div class="help-card__head">
					<h2>{i18n.t.gallery.blankCanvasTitle}</h2>
					<button type="button" class="help-close" aria-label={i18n.t.gallery.closeDialog} onclick={() => (blankCanvasOpen = false)}>
						<X size={18} weight="bold" />
					</button>
				</div>

				<p class="blank-note">{i18n.t.gallery.blankCanvasNote}</p>

				<canvas
					bind:this={doodleCanvasEl}
					class="doodle-canvas"
					width="360"
					height="420"
					onpointerdown={handleDoodleDown}
					onpointermove={handleDoodleMove}
					onpointerup={handleDoodleUp}
					onpointercancel={handleDoodleUp}
				></canvas>

				<div class="doodle-toolbar">
					<div class="doodle-swatches" role="radiogroup" aria-label="Brush color">
						{#each DOODLE_COLORS as col (col)}
							<button
								type="button"
								class={['doodle-swatch', doodleColor === col && 'doodle-swatch--active']}
								style:background-color={col}
								aria-label="Color {col}"
								aria-checked={doodleColor === col}
								role="radio"
								onclick={() => (doodleColor = col)}
							></button>
						{/each}
					</div>
					<button type="button" class="focus-btn focus-btn--glass" onclick={clearDoodle}>
						{i18n.t.gallery.blankCanvasClear}
					</button>
				</div>
			</div>
		</div>
	{/if}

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
	.studio-stage {
		position: fixed;
		inset: 0;
		z-index: 10;
		background-color: #241e18;
		overflow: hidden;
		touch-action: none;
		cursor: grab;
		user-select: none;
		-webkit-user-select: none;
	}

	.studio-stage--dragging {
		cursor: grabbing;
	}

	.studio-stage--pointer {
		cursor: pointer;
	}

	.studio-canvas {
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
		top: calc(var(--nav-height) + 3.7rem);
		transform: translateX(-50%);
		z-index: 28;
		pointer-events: none;
		display: inline-flex;
		align-items: center;
		gap: 0.55rem;
		padding: 0.4rem 0.9rem;
		border-radius: var(--radius-pill);
		background-color: rgba(24, 20, 16, 0.9);
		border: 1.5px solid var(--color-primary);
		box-shadow: 0 10px 28px rgba(0, 0, 0, 0.42);
		font-size: var(--text-xs);
		color: #f8f5ef;
	}

	.kbd-focus-pill span {
		color: rgba(246, 241, 231, 0.72);
	}

	.studio-veil {
		position: absolute;
		inset: 0;
		z-index: 5;
		background-color: #241e18;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: opacity 420ms var(--ease-out);
	}

	.studio-veil--hidden {
		opacity: 0;
		pointer-events: none;
	}

	.studio-loader {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.65rem;
	}

	.studio-loader__label {
		font-size: var(--text-xs);
		font-weight: 500;
		letter-spacing: 0.04em;
		color: rgba(245, 240, 230, 0.72);
	}

	.studio-loader__track {
		width: 150px;
		height: 2px;
		border-radius: var(--radius-pill);
		background-color: rgba(255, 255, 255, 0.14);
		overflow: hidden;
	}

	.studio-loader__fill {
		height: 100%;
		background-color: var(--color-primary);
		transition: width 220ms var(--ease-out);
	}

	.studio-hud {
		position: absolute;
		inset: 0;
		z-index: 12;
		pointer-events: none;
		opacity: 0;
		transition: opacity 380ms var(--ease-out);
	}

	.studio-hud--ready {
		opacity: 1;
	}

	.studio-lofi-btn {
		position: fixed;
		top: calc(var(--nav-height) + 0.85rem);
		left: 50%;
		transform: translateX(-50%);
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		height: 36px;
		padding: 0 0.9rem;
		border-radius: var(--radius-pill);
		background-color: rgba(26, 22, 18, 0.72);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
		border: 1px solid rgba(255, 255, 255, 0.16);
		color: rgba(255, 255, 255, 0.88);
		font-size: var(--text-xs);
		font-weight: 600;
		white-space: nowrap;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: rgba(26, 22, 18, 0.9);
			border-color: rgba(250, 179, 4, 0.55);
			color: var(--color-primary);
		}
	}

	.studio-lofi-btn--playing {
		border-color: rgba(250, 179, 4, 0.42);
		color: #f8f5ef;
	}

	.lofi-eq {
		display: inline-flex;
		align-items: flex-end;
		gap: 2px;
		height: 11px;
	}

	.lofi-eq span {
		width: 2px;
		border-radius: 2px;
		background-color: var(--color-primary);
		animation: lofiBounce 0.9s ease-in-out infinite;
	}

	.lofi-eq span:nth-child(1) {
		height: 5px;
		animation-delay: 0s;
	}

	.lofi-eq span:nth-child(2) {
		height: 10px;
		animation-delay: 0.2s;
	}

	.lofi-eq span:nth-child(3) {
		height: 7px;
		animation-delay: 0.4s;
	}

	@keyframes lofiBounce {
		0%,
		100% {
			transform: scaleY(0.45);
		}
		50% {
			transform: scaleY(1);
		}
	}

	.hud-help-btn {
		position: fixed;
		top: calc(var(--nav-height) + 0.85rem);
		right: 1rem;
		pointer-events: auto;
		width: 36px;
		height: 36px;
		border-radius: var(--radius-pill);
		background-color: rgba(26, 22, 18, 0.68);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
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
			background-color: rgba(26, 22, 18, 0.88);
			border-color: rgba(250, 179, 4, 0.55);
			color: var(--color-primary);
		}
	}

	@media (min-width: 768px) {
		.studio-lofi-btn {
		position: fixed;
		top: calc(var(--nav-height) + 0.85rem);
		left: 50%;
		transform: translateX(-50%);
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		height: 36px;
		padding: 0 0.9rem;
		border-radius: var(--radius-pill);
		background-color: rgba(26, 22, 18, 0.72);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
		border: 1px solid rgba(255, 255, 255, 0.16);
		color: rgba(255, 255, 255, 0.88);
		font-size: var(--text-xs);
		font-weight: 600;
		white-space: nowrap;
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: rgba(26, 22, 18, 0.9);
			border-color: rgba(250, 179, 4, 0.55);
			color: var(--color-primary);
		}
	}

	.studio-lofi-btn--playing {
		border-color: rgba(250, 179, 4, 0.42);
		color: #f8f5ef;
	}

	.lofi-eq {
		display: inline-flex;
		align-items: flex-end;
		gap: 2px;
		height: 11px;
	}

	.lofi-eq span {
		width: 2px;
		border-radius: 2px;
		background-color: var(--color-primary);
		animation: lofiBounce 0.9s ease-in-out infinite;
	}

	.lofi-eq span:nth-child(1) {
		height: 5px;
		animation-delay: 0s;
	}

	.lofi-eq span:nth-child(2) {
		height: 10px;
		animation-delay: 0.2s;
	}

	.lofi-eq span:nth-child(3) {
		height: 7px;
		animation-delay: 0.4s;
	}

	@keyframes lofiBounce {
		0%,
		100% {
			transform: scaleY(0.45);
		}
		50% {
			transform: scaleY(1);
		}
	}

	.hud-help-btn {
			right: 1.5rem;
		}
	}

	.focus-bar {
		position: fixed;
		left: 50%;
		bottom: calc(64px + env(safe-area-inset-bottom, 0px) + 0.9rem);
		transform: translateX(-50%);
		pointer-events: auto;
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0.35rem;
		border-radius: var(--radius-pill);
		background-color: rgba(24, 20, 16, 0.78);
		backdrop-filter: blur(18px);
		-webkit-backdrop-filter: blur(18px);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow: 0 12px 32px rgba(0, 0, 0, 0.36);
	}

	@media (min-width: 768px) {
		.focus-bar {
			bottom: 1.5rem;
		}
	}

	.focus-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 36px;
		padding: 0 1rem;
		border-radius: var(--radius-pill);
		font-size: var(--text-xs);
		font-weight: 600;
		white-space: nowrap;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);
	}

	.focus-btn--primary {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);
	}

	.focus-btn--glass {
		color: rgba(255, 255, 255, 0.88);
		&:hover {
			background-color: rgba(255, 255, 255, 0.12);
		}
	}

	.focus-label {
		padding: 0 0.75rem;
		font-size: var(--text-xs);
		font-weight: 600;
		color: rgba(246, 241, 231, 0.88);
		white-space: nowrap;
	}

	.blank-card {
		max-width: 420px;
	}

	.blank-note {
		font-size: var(--text-xs);
		line-height: 1.55;
		color: rgba(246, 241, 231, 0.74);
	}

	.doodle-canvas {
		width: 100%;
		aspect-ratio: 6 / 7;
		border-radius: var(--radius-md);
		border: 2px solid rgba(155, 121, 82, 0.55);
		cursor: crosshair;
		touch-action: none;
		display: block;
	}

	.doodle-toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.doodle-swatches {
		display: flex;
		align-items: center;
		gap: 0.45rem;
	}

	.doodle-swatch {
		width: 24px;
		height: 24px;
		border-radius: var(--radius-pill);
		border: 2px solid transparent;
		transition: transform var(--duration-fast) var(--ease-out);
	}

	.doodle-swatch--active {
		border-color: #ffffff;
		transform: scale(1.15);
	}

	.studio-caption {
		display: none;
	}

	@media (min-width: 768px) {
		.studio-caption {
			display: flex;
			flex-direction: column;
			gap: 0.15rem;
			position: fixed;
			left: 1.5rem;
			bottom: 1.25rem;
			padding: 0.55rem 0.9rem;
			border-radius: var(--radius-md);
			background-color: rgba(24, 20, 16, 0.62);
			backdrop-filter: blur(14px);
			-webkit-backdrop-filter: blur(14px);
			border: 1px solid rgba(255, 255, 255, 0.12);
		}
	}

	.studio-caption__kicker {
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.14em;
		text-transform: uppercase;
		color: var(--color-primary);
	}

	.studio-caption__row {
		display: flex;
		align-items: baseline;
		gap: 0.55rem;
	}

	.studio-caption h1 {
		font-size: var(--text-base);
		font-weight: 700;
		color: #f8f5ef;
	}

	.studio-caption__title--my {
		font-size: var(--text-sm);
	}

	.studio-caption__count {
		font-size: var(--text-xs);
		color: rgba(245, 240, 230, 0.65);
	}

	.studio-controls-right {
		position: fixed;
		right: 1rem;
		bottom: calc(64px + env(safe-area-inset-bottom, 0px) + 0.9rem);
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 0.5rem;
		pointer-events: auto;
	}

	.studio-overflow-btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		height: 30px;
		padding: 0 0.75rem;
		border-radius: var(--radius-pill);
		background-color: rgba(24, 20, 16, 0.76);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
		border: 1px solid rgba(250, 179, 4, 0.36);
		color: #f8f5ef;
		font-size: 11px;
		font-weight: 600;
		white-space: nowrap;
		box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: rgba(24, 20, 16, 0.92);
			border-color: var(--color-primary);
			color: var(--color-primary);
		}
	}

	@media (min-width: 768px) {
		.studio-controls-right {
			right: 1.5rem;
			bottom: 1.25rem;
		}
	}

	@media (max-width: 767px) {
		.studio-mobile-hidden {
			opacity: 0;
			pointer-events: none;
		}

		.view-toggle__btn {
			width: 36px;
			height: 36px;
			padding: 0;
			justify-content: center;
		}

		.view-toggle__btn span {
			display: none;
		}
	}

	.view-toggle {
		display: inline-flex;
		align-items: center;
		gap: 2px;
		padding: 3px;
		border-radius: var(--radius-pill);
		background-color: rgba(24, 20, 16, 0.74);
		backdrop-filter: blur(16px);
		-webkit-backdrop-filter: blur(16px);
		border: 1px solid rgba(255, 255, 255, 0.16);
		box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
	}

	.view-toggle__btn {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		min-height: 32px;
		padding: 0 0.75rem;
		border-radius: var(--radius-pill);
		font-size: var(--text-xs);
		font-weight: 600;
		color: rgba(255, 255, 255, 0.76);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: #ffffff;
		}
	}

	.view-toggle__btn--active {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);

		&:hover {
			color: var(--color-primary-ink);
		}
	}

	/* Instructions Overlay */
	.help-backdrop {
		position: fixed;
		inset: 0;
		z-index: 30;
		background-color: rgba(16, 13, 10, 0.56);
		backdrop-filter: blur(6px);
		-webkit-backdrop-filter: blur(6px);
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1rem;
	}

	.help-card {
		width: 100%;
		max-width: 480px;
		margin: 0 auto;
		padding: 1.4rem;
		border-radius: var(--radius-xl, 18px);
		background-color: rgba(28, 24, 20, 0.94);
		border: 1px solid rgba(255, 255, 255, 0.14);
		box-shadow: 0 24px 60px rgba(0, 0, 0, 0.45);
		display: flex;
		flex-direction: column;
		gap: 1rem;
		color: #f6f1e7;
	}

	@media (min-width: 768px) {
		.help-card {
			max-width: 480px;
			padding: 1.65rem 1.85rem;
		}
	}

	.help-card__head {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: 36px;
	}

	.help-close {
		position: absolute;
		right: 0;
		top: 50%;
		transform: translateY(-50%);
		width: 32px;
		height: 32px;
		border-radius: var(--radius-pill);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		color: rgba(246, 241, 231, 0.72);
		&:hover {
			background-color: rgba(255, 255, 255, 0.1);
			color: #ffffff;
		}
	}

	.help-grid {
		display: flex;
		flex-direction: column;
		gap: 0.65rem;
	}

	.help-welcome {
		min-height: 2.8rem;
		font-family: var(--font-display);
		font-size: clamp(1.35rem, 4.2vw, 1.85rem);
		font-weight: 700;
		line-height: 1.2;
		text-align: center;
		color: #f8f5ef;
		letter-spacing: -0.02em;
		margin: 0.1rem auto 0.25rem;
	}

	.help-cursor {
		display: inline-block;
		width: 2.5px;
		height: 0.95em;
		margin-left: 3px;
		vertical-align: -0.1em;
		background-color: var(--color-primary);
		animation: cursorBlink 0.75s step-end infinite;
	}

	@keyframes cursorBlink {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0;
		}
	}

	.help-section {
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
	}

	.help-section__title {
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		text-align: center;
		color: rgba(246, 241, 231, 0.6);
		opacity: 0;
		transform: translateY(10px);
		transition:
			opacity 320ms var(--ease-out),
			transform 320ms var(--ease-out);
	}

	.help-section--visible .help-section__title {
		opacity: 1;
		transform: translateY(0);
	}

	.help-item {
		display: grid;
		grid-template-columns: 36px 1fr;
		column-gap: 0.75rem;
		row-gap: 0.1rem;
		align-items: center;
		padding: 0.65rem 0.75rem;
		border-radius: var(--radius-md);
		background-color: rgba(255, 255, 255, 0.05);
		border: 1px solid rgba(255, 255, 255, 0.08);
		opacity: 0;
		transform: translateY(14px);
		transition:
			opacity 360ms var(--ease-out),
			transform 360ms var(--ease-out);
	}

	.help-section--visible .help-item {
		opacity: 1;
		transform: translateY(0);
	}

	.help-section--visible .help-stagger-1 {
		transition-delay: 80ms;
	}

	.help-section--visible .help-stagger-2 {
		transition-delay: 200ms;
	}

	.help-section--visible .help-stagger-3 {
		transition-delay: 320ms;
	}

	.help-item__badge {
		grid-row: span 2;
		width: 36px;
		height: 36px;
		border-radius: var(--radius-sm);
		background-color: rgba(250, 179, 4, 0.16);
		color: var(--color-primary);
		font-size: 12px;
		font-weight: 700;
		display: inline-flex;
		align-items: center;
		justify-content: center;
	}

	.help-item strong {
		font-size: var(--text-sm);
		font-weight: 600;
		color: #f8f5ef;
	}

	.help-item p {
		font-size: var(--text-xs);
		color: rgba(246, 241, 231, 0.68);
		line-height: 1.45;
	}

	.help-cta {
		width: 100%;
		min-height: 40px;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary);
		color: var(--color-primary-ink);
		font-size: var(--text-sm);
		font-weight: 600;
		opacity: 0;
		transform: translateY(14px);
		pointer-events: none;
		transition:
			filter var(--duration-fast) var(--ease-out),
			opacity 360ms var(--ease-out) 420ms,
			transform 360ms var(--ease-out) 420ms;

		&:hover {
			filter: brightness(1.06);
		}
	}

	.help-cta--visible {
		opacity: 1;
		transform: translateY(0);
		pointer-events: auto;
	}

	.cursor-pill {
		position: fixed;
		z-index: 25;
		pointer-events: none;
		transform: translate(14px, 14px) scale(0.92);
		opacity: 0;
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		padding: 0.35rem 0.7rem;
		border-radius: var(--radius-pill);
		background-color: rgba(24, 20, 16, 0.86);
		border: 1px solid rgba(250, 179, 4, 0.45);
		color: #ffffff;
		font-size: 11px;
		font-weight: 600;
		transition:
			opacity 140ms var(--ease-out),
			transform 140ms var(--ease-out);
	}

	.cursor-pill--visible {
		opacity: 1;
		transform: translate(14px, 14px) scale(1);
	}

	@media (prefers-reduced-motion: reduce) {
		.lofi-eq span,
		.help-cursor {
			animation: none;
		}

		.help-item,
		.help-section__title,
		.help-cta,
		.studio-veil,
		.studio-hud {
			transition: none;
		}
	}
</style>
