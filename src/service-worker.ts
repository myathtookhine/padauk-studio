/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true" />
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { build, files, version } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;
const CACHE_NAME = `padauk-studio-${version}`;

// Precache app build assets and small static files (skip large audio media so install is instant)
const PRECACHE_ASSETS = [
	...build,
	...files.filter((file) => !file.startsWith('/audio/'))
];

const PRECACHE_SET = new Set(PRECACHE_ASSETS);

sw.addEventListener('install', (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(CACHE_NAME);
			await cache.addAll(PRECACHE_ASSETS);
			await sw.skipWaiting();
		})()
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			const keys = await caches.keys();
			await Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key)));
			await sw.clients.claim();
		})()
	);
});

sw.addEventListener('fetch', (event) => {
	const { request } = event;

	// Only handle same-origin GET requests; never intercept Range (audio streaming) or external APIs
	if (request.method !== 'GET' || request.headers.has('range')) return;

	const url = new URL(request.url);
	if (url.origin !== sw.location.origin) return;

	// Cache-first for immutable build chunks and precached static files
	if (PRECACHE_SET.has(url.pathname)) {
		event.respondWith(
			(async () => {
				const cache = await caches.open(CACHE_NAME);
				const cached = await cache.match(request);
				if (cached) return cached;
				const response = await fetch(request);
				if (response.ok) {
					void cache.put(request, response.clone());
				}
				return response;
			})()
		);
		return;
	}

	// Network-first for page navigations with offline shell fallback
	if (request.mode === 'navigate') {
		event.respondWith(
			(async () => {
				try {
					const response = await fetch(request);
					if (response.ok && url.pathname === '/') {
						const cache = await caches.open(CACHE_NAME);
						void cache.put('/', response.clone());
					}
					return response;
				} catch {
					const cache = await caches.open(CACHE_NAME);
					const cachedShell = (await cache.match(request)) ?? (await cache.match('/'));
					if (cachedShell) return cachedShell;
					return new Response('Offline', {
						status: 503,
						headers: { 'Content-Type': 'text/plain; charset=utf-8' }
					});
				}
			})()
		);
	}
});
