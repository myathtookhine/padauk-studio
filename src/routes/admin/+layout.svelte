<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import House from 'phosphor-svelte/lib/House';
	import SignOut from 'phosphor-svelte/lib/SignOut';
	import BrandLogo from '$components/BrandLogo.svelte';
	import Button from '$components/ui/Button.svelte';
	import Alert from '$components/ui/Alert.svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { isSupabaseConfigured } from '$lib/supabase';
	import { adminNavItems } from '$lib/config/admin-nav';
	import { studioConfig } from '$lib/config/studio.config';

	let { children } = $props();

	const configured = isSupabaseConfigured();
	const isLoginPage = $derived(page.url.pathname === '/admin/login');
	const pathname = $derived(page.url.pathname);
	let navEl = $state<HTMLElement | null>(null);

	$effect(() => {
		auth.init();
	});

	$effect(() => {
		const nav = navEl;
		void pathname;
		if (!nav) return;
		tick().then(() => {
			nav.querySelector<HTMLElement>('.admin-nav__link--active')?.scrollIntoView({
				inline: 'nearest',
				block: 'nearest'
			});
		});
	});

	$effect(() => {
		if (!configured) return;
		if (auth.loading) return;
		if (!auth.user && !isLoginPage) {
			goto('/admin/login');
		} else if (auth.user && isLoginPage) {
			goto('/admin');
		}
	});

	async function handleSignOut() {
		await auth.signOut();
		goto('/admin/login');
	}

	function isNavActive(href: string) {
		if (href === '/admin') return pathname === '/admin';
		return pathname.startsWith(href);
	}
</script>

<svelte:head>
	<title>Admin — {studioConfig.name}</title>
</svelte:head>

{#if isLoginPage}
	{@render children()}
{:else if configured && auth.loading}
	<div class="admin-loading">
		<BrandLogo variant="white" size="md" showWordmark={false} />
		<p>Loading studio admin...</p>
	</div>
{:else if configured && !auth.user}
	<div class="admin-loading">
		<p>Redirecting to sign in...</p>
	</div>
{:else}
	<header class="admin-header">
		<div class="admin-header__inner">
			<div class="admin-header__row">
				<div class="admin-header__left">
					<a href="/admin" class="admin-header__brand" aria-label="{studioConfig.name} Admin">
						<BrandLogo variant="white" size="lg" hideWordmarkOnMobile />
					</a>
				</div>

				<div class="admin-header__right">
					<Button href="/" variant="ghost" size="sm">
						<House size={16} />
						<span>Homepage</span>
					</Button>

					{#if auth.user}
						<Button variant="ghost" size="sm" ariaLabel="Sign out" onclick={handleSignOut}>
							<SignOut size={16} />
							<span class="signout-label">Sign out</span>
						</Button>
					{/if}
				</div>
			</div>

			<nav class="admin-nav" bind:this={navEl} aria-label="Admin sections">
				{#each adminNavItems as item (item.id)}
					<a
						href={item.href}
						class={['admin-nav__link', isNavActive(item.href) && 'admin-nav__link--active']}
						aria-current={isNavActive(item.href) ? 'page' : undefined}
					>
						{item.label}
					</a>
				{/each}
			</nav>
		</div>
	</header>

	<div class="admin-shell">
		{#if !configured}
			<Alert tone="warning" title="Supabase not connected yet.">
				Add <code class="inline-code">PUBLIC_SUPABASE_URL</code> and
				<code class="inline-code">PUBLIC_SUPABASE_ANON_KEY</code> in
				<code class="inline-code">.env</code> and run the SQL migration to enable live auth and CRUD.
			</Alert>
		{/if}

		<main class="admin-main">
			{@render children()}
		</main>
	</div>
{/if}

<style>
	.admin-loading {
		min-height: 70dvh;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1rem;
		color: var(--text-muted);
		font-size: var(--text-sm);
	}

	.admin-header {
		position: sticky;
		top: 0;
		z-index: 30;
		max-width: 960px;
		margin: 0 auto;
		padding: 0 1rem;
	}

	.admin-header__inner {
		padding: 0.9rem 1.1rem 0;
		background-color: rgba(30, 30, 30, 0.92);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border: 1px solid var(--border-subtle);
		border-top: none;
		border-radius: 0 0 var(--radius-sm) var(--radius-sm);
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.admin-shell {
		max-width: 960px;
		margin: 0 auto;
		padding: 1.5rem 1rem 2.5rem;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	@media (min-width: 768px) {
		.admin-header {
			padding: 0 1.75rem;
		}

		.admin-header__inner {
			padding: 1.05rem 1.4rem 0;
		}

		.admin-shell {
			padding: 1.75rem 1.75rem 2.5rem;
		}
	}

	.admin-header__row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.admin-header__left {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
	}

	.admin-header__brand {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		white-space: nowrap;
	}

	.admin-header__right {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		flex-shrink: 0;
	}

	.signout-label {
		display: none;
	}

	@media (min-width: 640px) {
		.admin-header__right {
			gap: 0.45rem;
		}

		.signout-label {
			display: inline;
		}
	}

	.admin-nav {
		display: flex;
		align-items: center;
		gap: 0.25rem;
		overflow-x: auto;
		scrollbar-width: none;
		margin-inline: -0.75rem;
		padding-inline: 0.75rem;

		&::-webkit-scrollbar {
			display: none;
		}
	}

	.admin-nav__link {
		position: relative;
		display: inline-flex;
		align-items: center;
		height: 42px;
		padding: 0 0.75rem;
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
		white-space: nowrap;
		transition: color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
		}
	}

	.admin-nav__link--active {
		color: var(--text-primary);
		font-weight: 600;
	}

	.admin-nav__link--active::after {
		content: '';
		position: absolute;
		left: 0.75rem;
		right: 0.75rem;
		bottom: 0;
		height: 2px;
		background-color: var(--color-primary);
		border-radius: 2px 2px 0 0;
	}

	.inline-code {
		font-family: ui-monospace, monospace;
		font-size: 0.82rem;
		padding: 0.1rem 0.35rem;
		border-radius: 4px;
		background-color: rgba(0, 0, 0, 0.25);
	}

	.admin-main {
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}
</style>
