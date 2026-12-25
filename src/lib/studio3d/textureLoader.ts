import type * as ThreeTypes from 'three';

type THREEModule = typeof ThreeTypes;

export interface LoadedArtworkTexture {
	texture: ThreeTypes.Texture;
	naturalWidth: number;
	naturalHeight: number;
}

/**
 * Loads a cross-origin artwork image and optionally downscales it onto an offscreen canvas
 * so GPU texture memory stays low in walking views while preserving sRGB colors,
 * orientation, and exact natural dimensions.
 */
export function loadArtworkTexture(
	THREE: THREEModule,
	url: string,
	options: { maxDimension: number | null; anisotropy: number }
): Promise<LoadedArtworkTexture> {
	return new Promise((resolve, reject) => {
		const img = new Image();
		img.crossOrigin = 'anonymous';
		img.decoding = 'async';

		img.onload = () => {
			const naturalWidth = img.naturalWidth || img.width;
			const naturalHeight = img.naturalHeight || img.height;
			if (!naturalWidth || !naturalHeight) {
				reject(new Error('Image loaded with zero dimensions'));
				return;
			}

			const maxSide = Math.max(naturalWidth, naturalHeight);
			let texture: ThreeTypes.Texture;

			if (options.maxDimension !== null && maxSide > options.maxDimension) {
				const scale = options.maxDimension / maxSide;
				const targetW = Math.max(1, Math.round(naturalWidth * scale));
				const targetH = Math.max(1, Math.round(naturalHeight * scale));
				const canvas = document.createElement('canvas');
				canvas.width = targetW;
				canvas.height = targetH;
				const ctx = canvas.getContext('2d');
				if (ctx) {
					ctx.imageSmoothingEnabled = true;
					ctx.imageSmoothingQuality = 'high';
					ctx.drawImage(img, 0, 0, targetW, targetH);
					texture = new THREE.CanvasTexture(canvas);
				} else {
					texture = new THREE.Texture(img);
					texture.needsUpdate = true;
				}
			} else {
				texture = new THREE.Texture(img);
				texture.needsUpdate = true;
			}

			texture.colorSpace = THREE.SRGBColorSpace;
			texture.anisotropy = options.anisotropy;
			resolve({ texture, naturalWidth, naturalHeight });
		};

		img.onerror = () => {
			reject(new Error(`Failed to load image: ${url}`));
		};

		img.src = url;
	});
}

type ArtworkMaterial = ThreeTypes.MeshBasicMaterial | ThreeTypes.MeshStandardMaterial;

export interface FullResTextureManager {
	upgrade: (artworkId: string, url: string, mat: ArtworkMaterial) => void;
	release: () => void;
	dispose: () => void;
}

/**
 * Loads a full-resolution texture only for the currently zoomed painting, swaps it in
 * when ready, ignores stale responses if the user moved on, and disposes it when
 * stepping back or focusing another painting.
 */
export function createFullResTextureManager(
	THREE: THREEModule,
	anisotropy: number,
	onSwapped?: () => void
): FullResTextureManager {
	let disposed = false;
	let requestSeq = 0;
	let active: {
		artworkId: string;
		texture: ThreeTypes.Texture;
		mat: ArtworkMaterial;
		lowResMap: ThreeTypes.Texture | null;
	} | null = null;

	const release = () => {
		requestSeq += 1;
		if (!active) return;
		const prev = active;
		active = null;
		if (prev.mat.map === prev.texture) {
			prev.mat.map = prev.lowResMap;
			prev.mat.needsUpdate = true;
			onSwapped?.();
		}
		prev.texture.dispose();
	};

	const upgrade = (artworkId: string, url: string, mat: ArtworkMaterial) => {
		if (disposed || !url) return;
		if (active && active.artworkId === artworkId) return;

		release();
		const seq = ++requestSeq;

		loadArtworkTexture(THREE, url, { maxDimension: null, anisotropy })
			.then(({ texture }) => {
				if (disposed || seq !== requestSeq) {
					texture.dispose();
					return;
				}
				const lowResMap = mat.map;
				mat.map = texture;
				mat.needsUpdate = true;
				active = { artworkId, texture, mat, lowResMap };
				onSwapped?.();
			})
			.catch(() => {
				// Keep the walking-resolution texture if full-res fetch fails
			});
	};

	const dispose = () => {
		disposed = true;
		release();
	};

	return { upgrade, release, dispose };
}
