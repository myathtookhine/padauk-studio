export interface ArtworkTitleFields {
	title_en?: string | null;
	title_my?: string | null;
}

export function isUntitledArtwork(art: ArtworkTitleFields): boolean {
	const en = art.title_en?.trim() ?? '';
	const my = art.title_my?.trim() ?? '';
	if (!en && !my) return true;
	return en.toLowerCase() === 'untitled' && (!my || my === 'အမည်မဲ့');
}
