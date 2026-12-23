import type { Component } from 'svelte';
import SquaresFour from 'phosphor-svelte/lib/SquaresFour';
import Images from 'phosphor-svelte/lib/Images';
import Tag from 'phosphor-svelte/lib/Tag';
import Flask from 'phosphor-svelte/lib/Flask';
import GearSix from 'phosphor-svelte/lib/GearSix';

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
 * To add a new CMS module (e.g., Products), add an entry here and create its route under `src/routes/admin/`.
 */
export const adminNavItems: AdminNavItem[] = [
	{ id: 'dashboard', href: '/admin', label: 'Overview', icon: SquaresFour },
	{ id: 'artworks', href: '/admin/artworks', label: 'Artworks', icon: Images },
	{ id: 'categories', href: '/admin/categories', label: 'Categories', icon: Tag },
	{ id: 'lab', href: '/admin/lab', label: 'Lab', icon: Flask },
	{ id: 'settings', href: '/admin/settings', label: 'Settings', icon: GearSix }
];
