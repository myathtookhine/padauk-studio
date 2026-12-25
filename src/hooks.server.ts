import { createServerClient } from '@supabase/ssr';
import type { Handle } from '@sveltejs/kit';
import { env } from '$env/dynamic/public';

export const handle: Handle = async ({ event, resolve }) => {
	const url = env.PUBLIC_SUPABASE_URL;
	const key = env.PUBLIC_SUPABASE_ANON_KEY;

	if (url && key) {
		event.locals.supabase = createServerClient(url, key, {
			cookies: {
				getAll: () => event.cookies.getAll(),
				setAll: (cookiesToSet) => {
					try {
						for (const { name, value, options } of cookiesToSet) {
							event.cookies.set(name, value, {
								...options,
								path: '/'
							});
						}
					} catch {
						// Ignore async Supabase token-refresh cookie writes after the response is already generated
					}
				}
			}
		});
	} else {
		event.locals.supabase = null;
	}

	/**
	 * Safely validates the session by calling `getUser()` against Supabase Auth
	 * rather than trusting an unverified cookie payload from `getSession()`.
	 */
	event.locals.safeGetSession = async () => {
		const supabase = event.locals.supabase;
		if (!supabase) {
			return { session: null, user: null };
		}

		const {
			data: { session }
		} = await supabase.auth.getSession();
		if (!session) {
			return { session: null, user: null };
		}

		const {
			data: { user },
			error
		} = await supabase.auth.getUser();
		if (error || !user) {
			return { session: null, user: null };
		}

		return { session, user };
	};

	return resolve(event, {
		filterSerializedResponseHeaders(name) {
			return name === 'content-range' || name === 'x-supabase-api-version';
		}
	});
};
