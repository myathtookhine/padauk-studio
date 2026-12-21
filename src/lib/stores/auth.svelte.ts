import { browser } from '$app/environment';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabase } from '$lib/supabase';

class AuthStore {
	session = $state<Session | null>(null);
	user = $state<User | null>(null);
	loading = $state(true);
	private initialized = false;

	async init() {
		if (!browser || this.initialized) return;
		this.initialized = true;

		const supabase = getSupabase();
		if (!supabase) {
			this.loading = false;
			return;
		}

		const { data } = await supabase.auth.getSession();
		this.session = data.session;
		this.user = data.session?.user ?? null;
		this.loading = false;

		supabase.auth.onAuthStateChange((_event, nextSession) => {
			this.session = nextSession;
			this.user = nextSession?.user ?? null;
			this.loading = false;
		});
	}

	async signIn(email: string, password: string): Promise<{ error: string | null }> {
		const supabase = getSupabase();
		if (!supabase) return { error: 'Supabase is not configured. Check your .env file.' };

		const { error } = await supabase.auth.signInWithPassword({ email, password });
		return { error: error ? error.message : null };
	}

	async signOut() {
		const supabase = getSupabase();
		if (!supabase) return;
		await supabase.auth.signOut();
		this.session = null;
		this.user = null;
	}
}

export const auth = new AuthStore();
