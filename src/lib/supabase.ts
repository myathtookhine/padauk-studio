import { createBrowserClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { browser } from '$app/environment';
import { env } from '$env/dynamic/public';
import { network } from '$lib/stores/network.svelte';

const REQUEST_TIMEOUT_MS = 10_000;

let client: SupabaseClient | null = null;

async function networkAwareFetch(
	input: RequestInfo | URL,
	init?: RequestInit
): Promise<Response> {
	if (!browser) {
		return fetch(input, init);
	}

	if (!navigator.onLine) {
		network.markOffline();
		throw new TypeError('Failed to fetch');
	}

	const controller = new AbortController();
	let timedOut = false;
	const timer = setTimeout(() => {
		timedOut = true;
		controller.abort();
	}, REQUEST_TIMEOUT_MS);

	const callerSignal = init?.signal;
	const onCallerAbort = () => controller.abort();
	if (callerSignal) {
		if (callerSignal.aborted) {
			clearTimeout(timer);
			controller.abort();
		} else {
			callerSignal.addEventListener('abort', onCallerAbort, { once: true });
		}
	}

	try {
		const response = await fetch(input, { ...init, signal: controller.signal });
		network.markOnline(false);
		return response;
	} catch (err) {
		if (timedOut || !callerSignal?.aborted) {
			network.markOffline();
		}
		throw err;
	} finally {
		clearTimeout(timer);
		callerSignal?.removeEventListener('abort', onCallerAbort);
	}
}

export function getSupabase(): SupabaseClient | null {
	if (client) return client;
	const url = env.PUBLIC_SUPABASE_URL;
	const key = env.PUBLIC_SUPABASE_ANON_KEY;
	if (!url || !key) return null;

	// Cookie-based browser client synced with hooks.server.ts (no localStorage auth token)
	client = createBrowserClient(url, key, {
		global: {
			fetch: networkAwareFetch
		}
	});
	return client;
}

export function isSupabaseConfigured(): boolean {
	return Boolean(env.PUBLIC_SUPABASE_URL && env.PUBLIC_SUPABASE_ANON_KEY);
}
