export interface AdminNavItem {
	id: string;
	href: string;
	label: string;
}

/**
 * Modular Admin navigation list.
 * To add a new CMS module (e.g., Products), add an entry here and create its route under `src/routes/admin/`.
 */
export const adminNavItems: AdminNavItem[] = [
	{ id: 'dashboard', href: '/admin', label: 'Overview' },
	{ id: 'artworks', href: '/admin/artworks', label: 'Artworks' },
	{ id: 'categories', href: '/admin/categories', label: 'Categories' },
	{ id: 'lab', href: '/admin/lab', label: 'Lab' },
	{ id: 'settings', href: '/admin/settings', label: 'Settings' }
];
