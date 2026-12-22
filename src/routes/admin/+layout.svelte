<script lang="ts">
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import SignOut from 'phosphor-svelte/lib/SignOut';
	import WarningCircle from 'phosphor-svelte/lib/WarningCircle';
	import BrandLogo from '$components/BrandLogo.svelte';
	import Button from '$components/ui/Button.svelte';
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
	<div class="admin-shell">
		<header class="admin-header">
			<div class="admin-header__row">
				<div class="admin-header__left">
					<Button href="/" variant="icon" size="sm" ariaLabel="Back to Studio">
						<ArrowLeft size={16} weight="bold" />
					</Button>
					<a href="/admin" class="admin-header__brand">
						<BrandLogo variant="white" size="sm" />
						<span class="admin-badge">Admin</span>
					</a>
				</div>

				{#if auth.user}
					<Button variant="ghost" size="sm" ariaLabel="Sign out" onclick={handleSignOut}>
						<SignOut size={16} />
						<span class="signout-label">Sign out</span>
					</Button>
				{/if}
			</div>

			<nav class="admin-nav" bind:this={navEl} aria-label="Admin sections">
				{#each adminNavItems as item (item.id)}
					<a
						href={item.href}
						class={['admin-nav__link', isNavActive(item.href) && 'admin-nav__link--active']}
					>
						{item.label}
					</a>
				{/each}
			</nav>
		</header>

		{#if !configured}
			<div class="setup-banner" role="note">
				<WarningCircle size={20} weight="fill" />
				<div>
					<strong>Supabase not connected yet.</strong>
					Add <code>PUBLIC_SUPABASE_URL</code> and <code>PUBLIC_SUPABASE_ANON_KEY</code> in
					<code>.env</code> and run <code>supabase/schema.sql</code> to enable live auth and CRUD.
				</div>
			</div>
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

	.admin-shell {
		max-width: 960px;
		margin: 0 auto;
		padding: 1rem 1rem 4rem;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	@media (min-width: 768px) {
		.admin-shell {
			padding: 1.5rem 1.75rem 4rem;
		}
	}

	.admin-header {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding-bottom: 0.25rem;
		border-bottom: 1px solid var(--border-subtle);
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

	.signout-label {
		display: none;
	}

	@media (min-width: 480px) {
		.signout-label {
			display: inline;
		}
	}

	.admin-badge {
		font-size: 0.7rem;
		font-weight: 600;
		text-transform: uppercase;
		letter-spacing: 0.06em;
		padding: 0.18rem 0.5rem;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary-soft);
		color: var(--color-primary);
	}

	.admin-nav {
		display: flex;
		align-items: center;
		gap: 0.35rem;
		overflow-x: auto;
		scrollbar-width: none;
		padding-bottom: 0.65rem;

		&::-webkit-scrollbar {
			display: none;
		}
	}

	.admin-nav__link {
		padding: 0.45rem 0.95rem;
		border-radius: var(--radius-pill);
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
		white-space: nowrap;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
			background-color: var(--bg-surface);
		}
	}

	.admin-nav__link--active {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);
		font-weight: 600;

		&:hover {
			background-color: var(--color-primary);
			color: var(--color-primary-ink);
		}
	}

	.setup-banner {
		display: flex;
		align-items: flex-start;
		gap: 0.75rem;
		padding: 0.9rem 1.1rem;
		border-radius: var(--radius-md);
		background-color: var(--color-primary-soft);
		border: 1px solid rgba(250, 179, 4, 0.28);
		color: var(--text-primary);
		font-size: var(--text-sm);
		line-height: 1.5;
	}

	.setup-banner :global(svg) {
		color: var(--color-primary);
		margin-top: 2px;
	}

	.setup-banner code {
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
