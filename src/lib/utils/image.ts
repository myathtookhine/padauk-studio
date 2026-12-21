import { getSupabase } from '$lib/supabase';
import type { ArtworkImage } from '$types/studio';

export interface ProcessedImage {
	blob: Blob;
	width: number;
	height: number;
	fileName: string;
}

/**
 * Resizes (preserving aspect ratio) and compresses an image File to WebP in the browser,
 * returning the compressed Blob along with its exact pixel width and height.
 */
export async function compressToWebP(
	file: File,
	maxDimension = 2000,
	quality = 0.86
): Promise<ProcessedImage> {
	const bitmap = await createImageBitmap(file);
	let { width, height } = bitmap;

	if (width > maxDimension || height > maxDimension) {
		const scale = maxDimension / Math.max(width, height);
		width = Math.round(width * scale);
		height = Math.round(height * scale);
	}

	const canvas = document.createElement('canvas');
	canvas.width = width;
	canvas.height = height;
	const ctx = canvas.getContext('2d');
	if (!ctx) {
		bitmap.close();
		throw new Error('Could not initialize canvas 2D context');
	}

	ctx.drawImage(bitmap, 0, 0, width, height);
	bitmap.close();

	const blob = await new Promise<Blob>((resolve, reject) => {
		canvas.toBlob(
			(result) => (result ? resolve(result) : reject(new Error('WebP encoding failed'))),
			'image/webp',
			quality
		);
	});

	const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
	const fileName = `${Date.now()}-${baseName || 'image'}.webp`;

	return { blob, width, height, fileName };
}

/**
 * Compresses and uploads an image to the Supabase `studio-media` bucket.
 */
export async function uploadStudioImage(
	file: File,
	folder: 'artworks' | 'lab' | 'misc' = 'artworks'
): Promise<ArtworkImage> {
	const supabase = getSupabase();
	if (!supabase) throw new Error('Supabase is not configured');

	const processed = await compressToWebP(file);
	const path = `${folder}/${processed.fileName}`;

	const { error } = await supabase.storage.from('studio-media').upload(path, processed.blob, {
		contentType: 'image/webp',
		cacheControl: '31536000',
		upsert: false
	});

	if (error) throw new Error(error.message);

	const { data } = supabase.storage.from('studio-media').getPublicUrl(path);
	return {
		url: data.publicUrl,
		width: processed.width,
		height: processed.height,
		alt: ''
	};
}
