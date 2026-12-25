import type { Component } from 'svelte';
import SquaresFour from 'phosphor-svelte/lib/SquaresFour';
import Images from 'phosphor-svelte/lib/Images';
import Tag from 'phosphor-svelte/lib/Tag';
import Flask from 'phosphor-svelte/lib/Flask';
import ShoppingBag from 'phosphor-svelte/lib/ShoppingBag';
import GearSix from 'phosphor-svelte/lib/GearSix';
import { studioFeatures } from '$lib/stores/studioFeatures.svelte';

export interface AdminNavItem {
	id: string;
	href: string;
	label: string;
	icon: Component<{
		size?: number;
		weight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone';
	}>;
}

/**
 * Modular Admin navigation list.
 * Lab and Products tabs dynamically show/hide according to Studio Settings.
 */
export function getAdminNavItems(): AdminNavItem[] {
	return [
		{ id: 'dashboard', href: '/admin', label: 'Overview', icon: SquaresFour },
		{ id: 'artworks', href: '/admin/artworks', label: 'Artworks', icon: Images },
		{ id: 'categories', href: '/admin/categories', label: 'Categories', icon: Tag },
		...(studioFeatures.enableLab
			? [{ id: 'lab', href: '/admin/lab', label: 'Lab', icon: Flask }]
			: []),
		...(studioFeatures.enableProducts
			? [{ id: 'products', href: '/admin/products', label: 'Products', icon: ShoppingBag }]
			: []),
		{ id: 'settings', href: '/admin/settings', label: 'Settings', icon: GearSix }
	];
}
