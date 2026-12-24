export interface PaintingDimensions {
	pw: number;
	ph: number;
	hitW: number;
	hitH: number;
}

/**
 * Fits an image of (width × height) inside (maxW × maxH) preserving its exact true
 * aspect ratio with no cropping, stretching, or ratio-altering minimum side clamps.
 * Also returns comfortable tap-target dimensions (`hitW`, `hitH`) for thin strips.
 */
export function fitPaintingSize(
	width: number | null | undefined,
	height: number | null | undefined,
	maxW: number,
	maxH: number = maxW,
	minHitSide = 0.52
): PaintingDimensions {
	const hasValid =
		typeof width === 'number' &&
		typeof height === 'number' &&
		Number.isFinite(width) &&
		Number.isFinite(height) &&
		width > 0 &&
		height > 0;

	const aspect = hasValid ? width / height : 4 / 5;
	const boxAspect = maxW / maxH;

	let pw: number;
	let ph: number;
	if (aspect >= boxAspect) {
		pw = maxW;
		ph = maxW / aspect;
	} else {
		ph = maxH;
		pw = maxH * aspect;
	}

	return {
		pw,
		ph,
		hitW: Math.max(pw, minHitSide),
		hitH: Math.max(ph, minHitSide)
	};
}

export function hasStoredImageDimensions(
	width: number | null | undefined,
	height: number | null | undefined
): boolean {
	return (
		typeof width === 'number' &&
		typeof height === 'number' &&
		Number.isFinite(width) &&
		Number.isFinite(height) &&
		width > 0 &&
		height > 0
	);
}
