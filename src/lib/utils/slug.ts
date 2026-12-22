import { getSupabase } from '$lib/supabase';

export function slugify(input: string): string {
	return input
		.toLowerCase()
		.trim()
		.replace(/[^a-z0-9\s-]/g, '')
		.replace(/\s+/g, '-')
		.replace(/-+/g, '-')
		.replace(/^-|-$/g, '') || `item-${Date.now()}`;
}

export async function createUniqueSlug(
	table: 'artworks' | 'categories' | 'lab_items',
	title: string
): Promise<string> {
	const supabase = getSupabase();
	if (!supabase) throw new Error('Supabase is not configured');

	const base = slugify(title);
	const { data, error } = await supabase.from(table).select('slug').like('slug', `${base}%`);
	if (error) throw new Error(error.message);

	const taken = new Set((data ?? []).map((row) => row.slug as string));
	if (!taken.has(base)) return base;
	let suffix = 2;
	while (taken.has(`${base}-${suffix}`)) suffix++;
	return `${base}-${suffix}`;
}
