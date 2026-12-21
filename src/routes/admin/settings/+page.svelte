<script lang="ts">
	import EnvelopeSimple from 'phosphor-svelte/lib/EnvelopeSimple';
	import InstagramLogo from 'phosphor-svelte/lib/InstagramLogo';
	import GithubLogo from 'phosphor-svelte/lib/GithubLogo';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Textarea from '$components/ui/Textarea.svelte';
	import InputGroup from '$components/ui/InputGroup.svelte';
	import { getSupabase } from '$lib/supabase';
	import { studioConfig } from '$lib/config/studio.config';
	import { toast } from '$lib/stores/toast.svelte';
	import type { StudioSettings, SocialLink } from '$types/studio';

	let studioName = $state(studioConfig.name);
	let taglineEn = $state('');
	let taglineMy = $state('');
	let aboutEn = $state('');
	let aboutMy = $state('');
	let email = $state('');
	let instagram = $state('');
	let github = $state('');
	let enableProducts = $state(false);
	let saving = $state(false);

	$effect(() => {
		loadSettings();
	});

	async function loadSettings() {
		const supabase = getSupabase();
		if (!supabase) return;
		const { data } = await supabase.from('studio_settings').select('*').eq('id', 'default').maybeSingle();
		if (!data) return;

		const row = data as StudioSettings;
		studioName = row.studio_name || studioConfig.name;
		taglineEn = row.tagline_en || '';
		taglineMy = row.tagline_my || '';
		aboutEn = row.about_en || '';
		aboutMy = row.about_my || '';
		email = row.email || '';
		enableProducts = Boolean(row.enable_products);

		const socials = row.socials ?? [];
		instagram = socials.find((s) => s.platform === 'instagram')?.handle ?? '';
		github = socials.find((s) => s.platform === 'github')?.handle ?? '';
	}

	async function handleSave(e: SubmitEvent) {
		e.preventDefault();
		const supabase = getSupabase();
		if (!supabase) {
			toast.error('Connect Supabase in .env first.');
			return;
		}

		saving = true;
		const socials: SocialLink[] = [];
		if (instagram.trim()) {
			const clean = instagram.trim().replace(/^@/, '');
			socials.push({ platform: 'instagram', handle: `@${clean}`, url: `https://instagram.com/${clean}` });
		}
		if (github.trim()) {
			const clean = github.trim().replace(/^@/, '');
			socials.push({ platform: 'github', handle: `@${clean}`, url: `https://github.com/${clean}` });
		}

		const { error } = await supabase.from('studio_settings').upsert({
			id: 'default',
			studio_name: studioName.trim() || studioConfig.name,
			tagline_en: taglineEn.trim(),
			tagline_my: taglineMy.trim(),
			about_en: aboutEn.trim(),
			about_my: aboutMy.trim(),
			email: email.trim(),
			socials,
			enable_products: enableProducts,
			updated_at: new Date().toISOString()
		});

		saving = false;
		if (error) {
			toast.error(error.message);
			return;
		}
		toast.success('Studio settings saved');
	}
</script>

<section class="section-head">
	<h1>Studio Settings</h1>
	<p>Update your About page content, contact email, social links, and modular feature flags.</p>
</section>

<form class="settings-form" onsubmit={handleSave}>
	<Input label="Studio Name" bind:value={studioName} placeholder={studioConfig.name} />
	<Input label="Tagline (EN)" bind:value={taglineEn} placeholder="Independent art studio & creative lab" />
	<Input label="Tagline (MM)" bind:value={taglineMy} placeholder="တစ်ကိုယ်တော် ပန်းချီစတူဒီယို" />

	<Textarea label="About (EN)" bind:value={aboutEn} rows={4} maxlength={1000} showCount />
	<Textarea label="About (MM)" bind:value={aboutMy} rows={4} maxlength={1000} showCount />

	<Input label="Contact Email" type="email" bind:value={email} placeholder="hello@studio.com">
		{#snippet leading()}
			<EnvelopeSimple size={18} />
		{/snippet}
	</Input>

	<InputGroup label="Socials" hint="Handles only">
		<Input grouped bind:value={instagram} placeholder="@instagram">
			{#snippet leading()}
				<InstagramLogo size={18} />
			{/snippet}
		</Input>
		<Input grouped bind:value={github} placeholder="@github">
			{#snippet leading()}
				<GithubLogo size={18} />
			{/snippet}
		</Input>
	</InputGroup>

	<label class="toggle-row">
		<input type="checkbox" bind:checked={enableProducts} />
		<span>Enable future <strong>Products</strong> section</span>
	</label>

	<Button type="submit" variant="primary" fullWidth loading={saving}>Save Settings</Button>
</form>

<style>
	.section-head h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
		margin-bottom: 0.25rem;
	}

	.section-head p {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.settings-form {
		max-width: 560px;
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
	}

	.toggle-row {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
		font-size: var(--text-sm);
		color: var(--text-secondary);
		cursor: pointer;
	}

	.toggle-row input {
		accent-color: var(--color-primary);
		width: 16px;
		height: 16px;
	}
</style>
