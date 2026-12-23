import { browser } from '$app/environment';
import { toast } from '$lib/stores/toast.svelte';
import { i18n } from '$lib/i18n/index.svelte';

class NetworkStore {
	online = $state(true);
	simulatedOffline = $state(false);
	checking = $state(false);
	reconnectCount = $state(0);
	private initialized = false;

	get isOffline() {
		return this.simulatedOffline || !this.online;
	}

	init() {
		if (!browser || this.initialized) return;
		this.initialized = true;
		this.online = navigator.onLine;

		const handleOnline = () => {
			const wasOffline = !this.online;
			this.online = true;
			if (wasOffline && !this.simulatedOffline) {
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

	toggleSimulation() {
		if (this.simulatedOffline) {
			this.endSimulation();
		} else {
			this.simulatedOffline = true;
		}
	}

	endSimulation() {
		if (!this.simulatedOffline) return;
		this.simulatedOffline = false;
		if (this.online) {
			this.reconnectCount += 1;
			toast.success(i18n.t.offline.backOnline);
		}
	}

	async retry() {
		if (!browser || this.checking) return;

		if (this.simulatedOffline) {
			toast.warning(i18n.t.offline.stillOffline);
			return;
		}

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
