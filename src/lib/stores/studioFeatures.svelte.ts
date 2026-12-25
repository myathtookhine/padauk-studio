import { browser } from '$app/environment';
import { studioConfig } from '$lib/config/studio.config';
import { getSupabase } from '$lib/supabase';

class StudioFeaturesStore {
	enableLab = $state<boolean>(studioConfig.features.lab);
	enableProducts = $state<boolean>(studioConfig.features.products);
	private loaded = false;

	async load() {
		if (!browser || this.loaded) return;
		const supabase = getSupabase();
		if (!supabase) return;

		this.loaded = true;
		const { data, error } = await supabase
			.from('studio_settings')
			.select('enable_lab, enable_products')
			.eq('id', 'default')
			.maybeSingle();

		if (error || !data) {
			// Fallback gracefully if enable_lab column hasn't been migrated yet
			const fallback = await supabase
				.from('studio_settings')
				.select('enable_products')
				.eq('id', 'default')
				.maybeSingle();
			if (fallback.data) {
				this.enableProducts = Boolean(fallback.data.enable_products);
			}
			return;
		}

		this.enableLab = data.enable_lab ?? studioConfig.features.lab;
		this.enableProducts = Boolean(data.enable_products);
	}

	setFlags(flags: { enableLab?: boolean; enableProducts?: boolean }) {
		if (flags.enableLab !== undefined) {
			this.enableLab = flags.enableLab;
		}
		if (flags.enableProducts !== undefined) {
			this.enableProducts = flags.enableProducts;
		}
	}
}

export const studioFeatures = new StudioFeaturesStore();
