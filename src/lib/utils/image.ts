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

/** Deletes uploaded files by public URL. URLs outside the `studio-media` bucket are ignored. */
export async function removeStudioMedia(urls: string[]): Promise<boolean> {
	const supabase = getSupabase();
	if (!supabase) return false;

	const bucketUrl = supabase.storage.from('studio-media').getPublicUrl('').data.publicUrl.replace(/\/*$/, '/');
	const paths = urls
		.filter((url) => url.startsWith(bucketUrl))
		.map((url) => decodeURIComponent(url.slice(bucketUrl.length).split('?')[0]));
	if (paths.length === 0) return true;

	const { error } = await supabase.storage.from('studio-media').remove(paths);
	return !error;
}

export function isVideoUrl(url: string): boolean {
	return /\.(mp4|webm)(\?.*)?$/i.test(url);
}

/**
 * Uploads Lab cover media:
 * - Static images -> compressed to WebP
 * - Animated GIF -> uploaded directly (max 8MB)
 * - Short MP4/WebM loop -> uploaded directly (max 12MB)
 */
export async function uploadLabMedia(file: File): Promise<string> {
	const supabase = getSupabase();
	if (!supabase) throw new Error('Supabase is not configured');

	const isGif = file.type === 'image/gif';
	const isVideo = file.type === 'video/mp4' || file.type === 'video/webm';

	if (!isGif && !isVideo) {
		const uploaded = await uploadStudioImage(file, 'lab');
		return uploaded.url;
	}

	const maxBytes = isVideo ? 12 * 1024 * 1024 : 8 * 1024 * 1024;
	if (file.size > maxBytes) {
		throw new Error(`File too large. Max ${isVideo ? '12MB' : '8MB'} for ${isVideo ? 'video' : 'GIF'}.`);
	}

	const ext = isGif ? 'gif' : file.type === 'video/webm' ? 'webm' : 'mp4';
	const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-z0-9-_]/gi, '-').toLowerCase();
	const path = `lab/${Date.now()}-${baseName || 'media'}.${ext}`;

	const { error } = await supabase.storage.from('studio-media').upload(path, file, {
		contentType: file.type,
		cacheControl: '31536000',
		upsert: false
	});

	if (error) throw new Error(error.message);
	const { data } = supabase.storage.from('studio-media').getPublicUrl(path);
	return data.publicUrl;
}
