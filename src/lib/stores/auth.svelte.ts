import { browser } from '$app/environment';
import { invalidate } from '$app/navigation';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabase } from '$lib/supabase';

function clearLegacyLocalStorageTokens() {
	if (!browser) return;
	try {
		for (let i = localStorage.length - 1; i >= 0; i--) {
			const key = localStorage.key(i);
			if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
				localStorage.removeItem(key);
			}
		}
	} catch {
		// Ignore storage errors
	}
}

class AuthStore {
	session = $state<Session | null>(null);
	user = $state<User | null>(null);
	loading = $state(true);
	private initialized = false;

	/** Hydrate immediately from server-verified +layout.server.ts data (no loading flash). */
	hydrate(session: Session | null, user: User | null) {
		this.session = session;
		this.user = user;
		this.loading = false;
	}

	async init() {
		if (!browser || this.initialized) return;
		this.initialized = true;
		clearLegacyLocalStorageTokens();

		const supabase = getSupabase();
		if (!supabase) {
			this.loading = false;
			return;
		}

		const { data } = await supabase.auth.getUser();
		const { data: sessionData } = await supabase.auth.getSession();
		this.user = data.user ?? null;
		this.session = data.user ? sessionData.session : null;
		this.loading = false;

		supabase.auth.onAuthStateChange((_event, nextSession) => {
			const prevExpires = this.session?.expires_at;
			this.session = nextSession;
			this.user = nextSession?.user ?? null;
			this.loading = false;
			if (nextSession?.expires_at !== prevExpires) {
				void invalidate('supabase:auth');
			}
		});
	}

	async signIn(email: string, password: string): Promise<{ error: string | null }> {
		const supabase = getSupabase();
		if (!supabase) return { error: 'Supabase is not configured. Check your .env file.' };

		const { error } = await supabase.auth.signInWithPassword({ email, password });
		if (!error) {
			clearLegacyLocalStorageTokens();
			await invalidate('supabase:auth');
		}
		return { error: error ? error.message : null };
	}

	async signOut() {
		const supabase = getSupabase();
		clearLegacyLocalStorageTokens();
		if (!supabase) return;
		await supabase.auth.signOut();
		this.session = null;
		this.user = null;
		await invalidate('supabase:auth');
	}
}

export const auth = new AuthStore();
