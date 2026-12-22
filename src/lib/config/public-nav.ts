import type { Component } from 'svelte';
import House from 'phosphor-svelte/lib/House';
import Flask from 'phosphor-svelte/lib/Flask';
import Info from 'phosphor-svelte/lib/Info';
import { studioConfig } from '$lib/config/studio.config';
import { i18n } from '$lib/i18n/index.svelte';

export interface PublicNavItem {
	href: string;
	label: string;
	icon: Component<{ size?: number; weight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone' }>;
	match: (pathname: string) => boolean;
}

export function getPublicNavItems(): PublicNavItem[] {
	return [
		{
			href: '/',
			label: i18n.t.nav.artworks,
			icon: House,
			match: (p: string) => p === '/' || p.startsWith('/artworks')
		},
		...(studioConfig.features.lab
			? [
					{
						href: '/lab',
						label: i18n.t.nav.lab,
						icon: Flask,
						match: (p: string) => p.startsWith('/lab')
					}
				]
			: []),
		{
			href: '/about',
			label: i18n.t.nav.about,
			icon: Info,
			match: (p: string) => p.startsWith('/about')
		}
	];
}
