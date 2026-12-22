<script lang="ts">
	import EnvelopeSimple from 'phosphor-svelte/lib/EnvelopeSimple';
	import Plus from 'phosphor-svelte/lib/Plus';
	import Trash from 'phosphor-svelte/lib/Trash';
	import ArrowUp from 'phosphor-svelte/lib/ArrowUp';
	import ArrowDown from 'phosphor-svelte/lib/ArrowDown';
	import Link from 'phosphor-svelte/lib/Link';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Textarea from '$components/ui/Textarea.svelte';
	import Tabs from '$components/ui/Tabs.svelte';
	import SocialIcon from '$components/SocialIcon.svelte';
	import { SOCIAL_ICON_OPTIONS, getSocialIcon } from '$lib/config/social-icons';
	import { getSupabase } from '$lib/supabase';
	import { studioConfig } from '$lib/config/studio.config';
	import { toast } from '$lib/stores/toast.svelte';
	import type { StudioSettings, SocialLink } from '$types/studio';

	interface EditableSocial {
		id: string;
		icon: string;
		label: string;
		handle: string;
		url: string;
		pickerOpen: boolean;
	}

	let studioName = $state(studioConfig.name);
	let taglineEn = $state('');
	let taglineMy = $state('');
	let aboutEn = $state('');
	let aboutMy = $state('');
	let email = $state('');
	let socials = $state<EditableSocial[]>([]);
	let enableProducts = $state(false);
	let saving = $state(false);
	let loadState = $state<'loading' | 'ready' | 'error'>('loading');
	let langTab = $state<'en' | 'my'>('en');

	const enEmptyCount = $derived([taglineEn, aboutEn].filter((v) => !v.trim()).length);
	const myEmptyCount = $derived([taglineMy, aboutMy].filter((v) => !v.trim()).length);

	const langTabs = $derived([
		{ id: 'en', label: enEmptyCount > 0 ? `English (${enEmptyCount} empty)` : 'English' },
		{ id: 'my', label: myEmptyCount > 0 ? `မြန်မာ (${myEmptyCount} empty)` : 'မြန်မာ' }
	]);

	$effect(() => {
		loadSettings();
	});

	async function loadSettings() {
		const supabase = getSupabase();
		if (!supabase) {
			loadState = 'ready';
			return;
		}
		loadState = 'loading';
		const { data, error } = await supabase.from('studio_settings').select('*').eq('id', 'default').maybeSingle();
		if (error) {
			loadState = 'error';
			toast.error(error.message);
			return;
		}
		if (!data) {
			loadState = 'ready';
			return;
		}

		const row = data as StudioSettings;
		studioName = row.studio_name || studioConfig.name;
		taglineEn = row.tagline_en || '';
		taglineMy = row.tagline_my || '';
		aboutEn = row.about_en || '';
		aboutMy = row.about_my || '';
		email = row.email || '';
		enableProducts = Boolean(row.enable_products);

		socials = (row.socials ?? []).map((s) => {
			const iconKey = s.icon || s.platform || 'globe';
			const meta = getSocialIcon(iconKey);
			return {
				id: s.id || crypto.randomUUID(),
				icon: meta.id,
				label: s.label || meta.name,
				handle: s.handle || '',
				url: s.url || '',
				pickerOpen: false
			};
		});
		loadState = 'ready';
	}

	function addSocial() {
		socials = [
			...socials,
			{
				id: crypto.randomUUID(),
				icon: 'instagram',
				label: 'Instagram',
				handle: '',
				url: '',
				pickerOpen: true
			}
		];
	}

	function selectIcon(index: number, iconId: string) {
		const prevMeta = getSocialIcon(socials[index].icon);
		const nextMeta = getSocialIcon(iconId);
		const currentLabel = socials[index].label.trim();
		const shouldAutoRename = !currentLabel || currentLabel === prevMeta.name;

		socials[index].icon = nextMeta.id;
		if (shouldAutoRename) {
			socials[index].label = nextMeta.name;
		}
		socials[index].pickerOpen = false;
	}

	function togglePicker(index: number) {
		socials[index].pickerOpen = !socials[index].pickerOpen;
	}

	function moveSocial(index: number, direction: -1 | 1) {
		const target = index + direction;
		if (target < 0 || target >= socials.length) return;
		const copy = [...socials];
		[copy[index], copy[target]] = [copy[target], copy[index]];
		socials = copy;
	}

	function removeSocial(index: number) {
		socials = socials.filter((_, i) => i !== index);
	}

	async function handleSave(e: SubmitEvent) {
		e.preventDefault();
		const supabase = getSupabase();
		if (!supabase) {
			toast.error('Connect Supabase in .env first.');
			return;
		}

		saving = true;
		const cleanedSocials: SocialLink[] = socials
			.filter((s) => s.url.trim())
			.map((s) => {
				const rawUrl = s.url.trim();
				const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
				return {
					id: s.id,
					icon: s.icon,
					label: s.label.trim() || getSocialIcon(s.icon).name,
					handle: s.handle.trim(),
					url: normalizedUrl
				};
			});

		const { error } = await supabase.from('studio_settings').upsert({
			id: 'default',
			studio_name: studioName.trim() || studioConfig.name,
			tagline_en: taglineEn.trim(),
			tagline_my: taglineMy.trim(),
			about_en: aboutEn.trim(),
			about_my: aboutMy.trim(),
			email: email.trim(),
			socials: cleanedSocials,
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

<div class="settings-page">
	<section class="section-head">
		<h1>Studio Settings</h1>
		<p>Edit your About page, contact email and social links.</p>
	</section>

	{#if loadState === 'loading'}
		<p class="load-note">Loading settings...</p>
	{:else if loadState === 'error'}
		<div class="load-note" role="alert">
			<p>Could not load your saved settings.</p>
			<Button variant="secondary" size="sm" onclick={loadSettings}>Try again</Button>
		</div>
	{:else}
	<form class="settings-form" onsubmit={handleSave}>
	<Input label="Studio Name" bind:value={studioName} placeholder={studioConfig.name} />

	<Tabs items={langTabs} bind:active={langTab} variant="underline" />

	{#if langTab === 'en'}
		<div class="lang-fields">
			<Input label="Tagline" bind:value={taglineEn} placeholder="Independent art studio & creative lab" />
			<Textarea label="About" bind:value={aboutEn} rows={4} maxlength={1000} showCount />
		</div>
	{:else}
		<div class="lang-fields" lang="my">
			<Input label="စာတန်းတို (မြန်မာ)" bind:value={taglineMy} placeholder="တစ်ကိုယ်တော် ပန်းချီစတူဒီယို" />
			<Textarea label="အကြောင်းအရာ (မြန်မာ)" bind:value={aboutMy} rows={4} maxlength={1000} showCount />
		</div>
	{/if}

	<Input label="Contact Email" type="email" bind:value={email} placeholder="hello@studio.com">
		{#snippet leading()}
			<EnvelopeSimple size={18} />
		{/snippet}
	</Input>

	<section class="socials-section">
		<div class="socials-head">
			<div>
				<h2>Social Links</h2>
				<p>Choose any Phosphor icon, set a custom display name, and add your link.</p>
			</div>
			<Button variant="secondary" size="sm" onclick={addSocial}>
				<Plus size={15} weight="bold" />
				<span>Add Link</span>
			</Button>
		</div>

		{#if socials.length > 0}
			<div class="social-list">
				{#each socials as social, idx (social.id)}
					<div class="social-card">
						<div class="social-card__bar">
							<button
								type="button"
								class={['icon-trigger', social.pickerOpen && 'icon-trigger--open']}
								onclick={() => togglePicker(idx)}
								title="Choose icon"
							>
								<SocialIcon icon={social.icon} size={19} />
								<span>{getSocialIcon(social.icon).name}</span>
							</button>

							<div class="social-card__controls">
								<Button
									variant="icon"
									size="sm"
									ariaLabel="Move up"
									disabled={idx === 0}
									onclick={() => moveSocial(idx, -1)}
								>
									<ArrowUp size={14} weight="bold" />
								</Button>
								<Button
									variant="icon"
									size="sm"
									ariaLabel="Move down"
									disabled={idx === socials.length - 1}
									onclick={() => moveSocial(idx, 1)}
								>
									<ArrowDown size={14} weight="bold" />
								</Button>
								<Button
									variant="icon"
									size="sm"
									ariaLabel="Remove social link"
									onclick={() => removeSocial(idx)}
								>
									<Trash size={14} />
								</Button>
							</div>
						</div>

						{#if social.pickerOpen}
							<div class="icon-picker" role="listbox" aria-label="Choose social icon">
								{#each SOCIAL_ICON_OPTIONS as opt (opt.id)}
									<button
										type="button"
										class={['icon-opt', social.icon === opt.id && 'icon-opt--active']}
										onclick={() => selectIcon(idx, opt.id)}
										title={opt.name}
									>
										<opt.component size={18} />
										<span>{opt.name}</span>
									</button>
								{/each}
							</div>
						{/if}

						<div class="social-fields">
							<Input label="Display Name" bind:value={social.label} placeholder="Instagram" />
							<Input label="Handle / Subtitle (optional)" bind:value={social.handle} placeholder="@padaukstudio" />
						</div>

						<Input
							label="Link URL"
							type="url"
							bind:value={social.url}
							placeholder={getSocialIcon(social.icon).placeholder}
						>
							{#snippet leading()}
								<Link size={17} />
							{/snippet}
						</Input>
					</div>
				{/each}
			</div>
		{:else}
			<div class="socials-empty">
				<p>No social links added yet.</p>
				<Button variant="secondary" size="sm" onclick={addSocial}>
					<Plus size={15} weight="bold" />
					<span>Add First Social Link</span>
				</Button>
			</div>
		{/if}
	</section>

	<label class="toggle-row">
		<input type="checkbox" bind:checked={enableProducts} />
		<span>Enable future <strong>Products</strong> section</span>
	</label>

	<Button type="submit" variant="primary" fullWidth loading={saving}>Save Settings</Button>
	</form>
	{/if}
</div>

<style>
	.load-note {
		display: grid;
		justify-items: center;
		gap: var(--space-3);
		padding: var(--space-8) 0;
		color: var(--text-muted);
	}

	.settings-page {
		width: 100%;
		max-width: 640px;
		margin: 0 auto;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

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
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 1.15rem;
	}

	.lang-fields {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.socials-section {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
		margin-top: 0.4rem;
	}

	.socials-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.socials-head h2 {
		font-size: var(--text-lg);
		font-weight: 600;
	}

	.socials-head p {
		font-size: var(--text-xs);
		color: var(--text-muted);
		margin-top: 0.15rem;
	}

	.social-list {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}

	.social-card {
		padding: 1rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}

	.social-card__bar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.icon-trigger {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		height: 36px;
		padding: 0 0.85rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		color: var(--text-primary);
		font-size: var(--text-sm);
		font-weight: 500;
		transition: border-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-strong);
		}
	}

	.icon-trigger--open {
		border-color: var(--color-primary);
		color: var(--color-primary);
	}

	.social-card__controls {
		display: flex;
		align-items: center;
		gap: 0.65rem;
	}

	.icon-picker {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
		gap: 0.4rem;
		padding: 0.65rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		max-height: 220px;
		overflow-y: auto;
	}

	.icon-opt {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		padding: 0.45rem 0.6rem;
		border-radius: var(--radius-sm);
		font-size: var(--text-xs);
		color: var(--text-secondary);
		text-align: left;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-surface);
			color: var(--text-primary);
		}
	}

	.icon-opt--active {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);
		font-weight: 600;

		&:hover {
			background-color: var(--color-primary);
			color: var(--color-primary-ink);
		}
	}

	.social-fields {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
		gap: 0.75rem;
	}

	.socials-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		padding: 1.5rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px dashed var(--border-default);
		color: var(--text-muted);
		font-size: var(--text-sm);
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
