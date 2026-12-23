import { browser } from '$app/environment';
import { toast } from '$lib/stores/toast.svelte';
import { i18n } from '$lib/i18n/index.svelte';

class NetworkStore {
	online = $state(true);
	checking = $state(false);
	reconnectCount = $state(0);
	private initialized = false;

	get isOffline() {
		return !this.online;
	}

	init() {
		if (!browser || this.initialized) return;
		this.initialized = true;
		this.online = navigator.onLine;

		const handleOnline = () => {
			const wasOffline = !this.online;
			this.online = true;
			if (wasOffline) {
				this.reconnectCount += 1;
				toast.success(i18n.t.offline.backOnline);
			}
		};

		const handleOffline = () => {
			this.online = false;
		};

		window.addEventListener('online', handleOnline);
		window.addEventListener('offline', handleOffline);
	}

	async retry() {
		if (!browser || this.checking) return;

		this.checking = true;
		try {
			const res = await fetch(`/favicon.svg?ping=${Date.now()}`, {
				method: 'HEAD',
				cache: 'no-store'
			});
			if (res.ok || navigator.onLine) {
				this.online = true;
				this.reconnectCount += 1;
				toast.success(i18n.t.offline.backOnline);
			} else {
				this.online = false;
				toast.warning(i18n.t.offline.stillOffline);
			}
		} catch {
			this.online = false;
			toast.warning(i18n.t.offline.stillOffline);
		} finally {
			this.checking = false;
		}
	}
}

export const network = new NetworkStore();
