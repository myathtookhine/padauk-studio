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

export interface UnusedMediaFile {
	path: string;
	name: string;
	folder: 'artworks' | 'lab';
	size: number;
}

/**
 * Lists files in `studio-media` (`artworks/` and `lab/`) that are not referenced
 * by any row in `artworks` (draft or published) or `lab_items`.
 */
export async function listUnusedStudioMedia(): Promise<UnusedMediaFile[]> {
	const supabase = getSupabase();
	if (!supabase) throw new Error('Supabase is not configured');

	const bucketUrl = supabase.storage
		.from('studio-media')
		.getPublicUrl('')
		.data.publicUrl.replace(/\/*$/, '/');

	const [artRes, labRes] = await Promise.all([
		supabase.from('artworks').select('images', { count: 'exact' }),
		supabase.from('lab_items').select('cover_url', { count: 'exact' })
	]);

	if (artRes.error) throw new Error(artRes.error.message);
	if (labRes.error) throw new Error(labRes.error.message);
	if ((artRes.data?.length ?? 0) < (artRes.count ?? 0) || (labRes.data?.length ?? 0) < (labRes.count ?? 0)) {
		throw new Error('Could not verify all database records safely. Cleanup aborted.');
	}

	const usedPaths = new Set<string>();
	const recordUrl = (url?: string | null) => {
		if (!url || !url.startsWith(bucketUrl)) return;
		const path = decodeURIComponent(url.slice(bucketUrl.length).split('?')[0]);
		if (path) usedPaths.add(path);
	};

	for (const row of (artRes.data as { images?: ArtworkImage[] }[]) ?? []) {
		for (const img of row.images ?? []) {
			recordUrl(img?.url);
		}
	}
	for (const row of (labRes.data as { cover_url?: string }[]) ?? []) {
		recordUrl(row.cover_url);
	}

	const unused: UnusedMediaFile[] = [];
	const folders: Array<'artworks' | 'lab'> = ['artworks', 'lab'];

	for (const folder of folders) {
		let offset = 0;
		const limit = 100;
		while (true) {
			const { data, error } = await supabase.storage.from('studio-media').list(folder, {
				limit,
				offset,
				sortBy: { column: 'created_at', order: 'desc' }
			});
			if (error) throw new Error(error.message);
			const entries = data ?? [];
			for (const entry of entries) {
				if (!entry.name || entry.name === '.emptyFolderPlaceholder' || !entry.id) continue;
				const fullPath = `${folder}/${entry.name}`;
				if (!usedPaths.has(fullPath)) {
					const metaSize =
						entry.metadata && typeof entry.metadata.size === 'number' ? entry.metadata.size : 0;
					unused.push({
						path: fullPath,
						name: entry.name,
						folder,
						size: metaSize
					});
				}
			}
			if (entries.length < limit) break;
			offset += limit;
		}
	}

	return unused;
}

/** Deletes exact storage object paths in batches of 50. */
export async function deleteStudioMediaPaths(paths: string[]): Promise<number> {
	const supabase = getSupabase();
	if (!supabase) throw new Error('Supabase is not configured');
	if (paths.length === 0) return 0;

	let deleted = 0;
	for (let i = 0; i < paths.length; i += 50) {
		const chunk = paths.slice(i, i + 50);
		const { data, error } = await supabase.storage.from('studio-media').remove(chunk);
		if (error) throw new Error(error.message);
		deleted += data?.length ?? 0;
	}
	return deleted;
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
