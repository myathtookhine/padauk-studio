import js from '@eslint/js';
import svelte from 'eslint-plugin-svelte';
import globals from 'globals';
import ts from 'typescript-eslint';
import svelteConfig from './svelte.config.js';

export default ts.config(
	js.configs.recommended,
	...ts.configs.recommended,
	...svelte.configs.recommended,
	{
		languageOptions: {
			globals: {
				...globals.browser,
				...globals.node
			}
		}
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts', '**/*.svelte.js'],
		languageOptions: {
			parserOptions: {
				extraFileExtensions: ['.svelte'],
				parser: ts.parser,
				svelteConfig
			}
		}
	},
	{
		rules: {
			// Svelte 5 rune files and intentional underscore-prefixed unused args
			'@typescript-eslint/no-unused-vars': [
				'error',
				{ argsIgnorePattern: '^_', varsIgnorePattern: '^_' }
			],
			// App uses standard <a href="..."> without base path prefixing
			'svelte/no-navigation-without-resolve': 'off',
			// Local scratch Map/Set inside $derived.by and Three.js loops are intentionally non-reactive
			'svelte/prefer-svelte-reactivity': 'off'
		}
	},
	{
		ignores: ['.svelte-kit/', '.wrangler/', 'build/', 'dist/', 'node_modules/']
	}
);
