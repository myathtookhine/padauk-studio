<script lang="ts">
	import { goto } from '$app/navigation';
	import EnvelopeSimple from 'phosphor-svelte/lib/EnvelopeSimple';
	import LockSimple from 'phosphor-svelte/lib/LockSimple';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import BrandLogo from '$components/BrandLogo.svelte';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Alert from '$components/ui/Alert.svelte';
	import { auth } from '$lib/stores/auth.svelte';
	import { toast } from '$lib/stores/toast.svelte';

	let email = $state('');
	let password = $state('');
	let submitting = $state(false);
	let errorMsg = $state('');
	let submitted = $state(false);
	let touchedEmail = $state(false);
	let touchedPassword = $state(false);

	const emailError = $derived.by(() => {
		if (!touchedEmail && !submitted) return '';
		const trimmed = email.trim();
		if (!trimmed) return 'Email is required.';
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Enter a valid email address.';
		return '';
	});

	const passwordError = $derived(
		(touchedPassword || submitted) && !password ? 'Password is required.' : ''
	);

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		submitted = true;
		errorMsg = '';

		if (emailError || passwordError) {
			return;
		}

		submitting = true;
		const { error } = await auth.signIn(email.trim(), password);
		submitting = false;

		if (error) {
			errorMsg = error;
			toast.error(error);
			return;
		}

		toast.success('Signed in');
		goto('/admin');
	}
</script>

<div class="login-wrap">
	<div class="login-card">
		<div class="login-card__top">
			<Button href="/" variant="icon" size="sm" ariaLabel="Back to Studio">
				<ArrowLeft size={16} weight="bold" />
			</Button>
			<BrandLogo variant="white" size="md" localized={false} />
		</div>

		<div class="login-card__head">
			<h1>Owner Sign In</h1>
			<p>Sign in with your Supabase owner account to manage artworks and lab projects.</p>
		</div>

		<form class="login-form" novalidate onsubmit={handleSubmit}>
			<Input
				label="Email"
				type="email"
				bind:value={email}
				placeholder="owner@studio.com"
				required
				state={emailError ? 'danger' : touchedEmail && email.trim() ? 'success' : 'default'}
				message={emailError}
				onblur={() => (touchedEmail = true)}
			>
				{#snippet leading()}
					<EnvelopeSimple size={18} />
				{/snippet}
			</Input>

			<Input
				label="Password"
				type="password"
				bind:value={password}
				placeholder="••••••••"
				required
				state={passwordError ? 'danger' : 'default'}
				message={passwordError}
				onblur={() => (touchedPassword = true)}
			>
				{#snippet leading()}
					<LockSimple size={18} />
				{/snippet}
			</Input>

			{#if errorMsg}
				<Alert tone="danger">{errorMsg}</Alert>
			{/if}

			<Button type="submit" variant="primary" fullWidth loading={submitting}>
				Sign In
			</Button>
		</form>
	</div>
</div>

<style>
	.login-wrap {
		min-height: 90dvh;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 1.5rem 1rem;
	}

	.login-card {
		width: 100%;
		max-width: 420px;
		padding: 1.75rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.login-card__top {
		display: flex;
		align-items: center;
		gap: 0.75rem;
	}

	.login-card__head h1 {
		font-size: var(--text-xl);
		font-weight: 700;
		margin-bottom: 0.35rem;
	}

	.login-card__head p {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.login-form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}
</style>
