import { browser } from '$app/environment';
import { env } from '$env/dynamic/public';
import { toast } from '$lib/stores/toast.svelte';
import { i18n } from '$lib/i18n/index.svelte';

const PING_TIMEOUT_MS = 6000;

async function pingConnectivity(): Promise<boolean> {
	if (!browser) return true;
	if (!navigator.onLine) return false;

	const supabaseUrl = env.PUBLIC_SUPABASE_URL?.replace(/\/+$/, '');
	const supabaseKey = env.PUBLIC_SUPABASE_ANON_KEY;
	const targetUrl = supabaseUrl
		? `${supabaseUrl}/rest/v1/?ping=${Date.now()}`
		: `/favicon.svg?ping=${Date.now()}`;

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), PING_TIMEOUT_MS);

	try {
		await fetch(targetUrl, {
			method: 'HEAD',
			cache: 'no-store',
			signal: controller.signal,
			headers: supabaseUrl && supabaseKey ? { apikey: supabaseKey } : undefined
		});
		return true;
	} catch {
		return false;
	} finally {
		clearTimeout(timer);
	}
}

class NetworkStore {
	online = $state(true);
	checking = $state(false);
	reconnectCount = $state(0);
	private initialized = false;
	private pollTimer: ReturnType<typeof setInterval> | null = null;

	get isOffline() {
		return !this.online;
	}

	init() {
		if (!browser || this.initialized) return;
		this.initialized = true;
		this.online = navigator.onLine;
		if (!this.online) {
			this.startRecoveryPoll();
		}

		const handleOnline = async () => {
			if (await pingConnectivity()) {
				this.markOnline(true);
			}
		};

		const handleOffline = () => {
			this.markOffline();
		};

		window.addEventListener('online', handleOnline);
		window.addEventListener('offline', handleOffline);
	}

	markOffline() {
		this.online = false;
		this.startRecoveryPoll();
	}

	markOnline(announce = true) {
		const wasOffline = !this.online;
		this.online = true;
		this.stopRecoveryPoll();
		if (wasOffline) {
			this.reconnectCount += 1;
			if (announce) {
				toast.success(i18n.t.offline.backOnline);
			}
		}
	}

	private startRecoveryPoll() {
		if (!browser || this.pollTimer) return;
		this.pollTimer = setInterval(async () => {
			if (this.online || this.checking || document.visibilityState === 'hidden') return;
			if (await pingConnectivity()) {
				this.markOnline(true);
			}
		}, 10_000);
	}

	private stopRecoveryPoll() {
		if (this.pollTimer) {
			clearInterval(this.pollTimer);
			this.pollTimer = null;
		}
	}

	async retry() {
		if (!browser || this.checking) return;

		this.checking = true;
		try {
			const reachable = await pingConnectivity();
			if (reachable) {
				this.markOnline(true);
			} else {
				this.markOffline();
				toast.warning(i18n.t.offline.stillOffline);
			}
		} finally {
			this.checking = false;
		}
	}
}

export const network = new NetworkStore();
