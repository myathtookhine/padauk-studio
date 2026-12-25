import adapter from '@sveltejs/adapter-cloudflare';
import { vitePreprocess } from '@sveltejs/vite-plugin-svelte';

/** @type {import('@sveltejs/kit').Config} */
const config = {
	preprocess: vitePreprocess(),
	kit: {
		adapter: adapter(),
		serviceWorker: {
			register: false
		},
		alias: {
			$components: 'src/lib/components',
			$styles: 'src/styles',
			$types: 'src/lib/types'
		}
	}
};

export default config;
