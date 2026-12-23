export interface ArtworkTitleFields {
	title_en?: string | null;
	title_my?: string | null;
}

export function isUntitledArtwork(art: ArtworkTitleFields): boolean {
	const en = art.title_en?.trim() ?? '';
	const my = art.title_my?.trim() ?? '';
	if (!en && !my) return true;
	return (
		en.toLowerCase() === 'untitled' &&
		(!my || my.toLowerCase() === 'untitled' || my === 'အမည်မဲ့')
	);
}

export function getArtworkCategoryIds(art: {
	category_ids?: string[] | null;
	category_id?: string | null;
}): string[] {
	if (Array.isArray(art.category_ids) && art.category_ids.length > 0) {
		return Array.from(new Set(art.category_ids.filter(Boolean)));
	}
	return art.category_id ? [art.category_id] : [];
}
