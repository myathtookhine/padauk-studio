import type { Locale } from '$types/studio';

export interface StudioConfig {
	name: string;
	shortName: string;
	description: string;
	defaultLocale: Locale;
	supportedLocales: Locale[];
	features: {
		lab: boolean;
		products: boolean;
		bilingual: boolean;
	};
	gallery: {
		mobileColumns: number;
		desktopColumns: number;
	};
}

/**
 * Single configuration file for customizing this studio template.
 * Fork or clone the repo, edit the values below, replace `static/logo-white.svg`,
 * and adjust brand colors in `src/styles/tokens.css`.
 */
export const studioConfig: StudioConfig = {
	name: 'Padauk Studio',
	shortName: 'Padauk',
	description: 'Independent Art Studio & Creative Lab',
	defaultLocale: 'en',
	supportedLocales: ['en', 'my'],
	features: {
		lab: true,
		products: false,
		bilingual: true
	},
	gallery: {
		mobileColumns: 2,
		desktopColumns: 3
	}
};
