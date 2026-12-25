<script lang="ts">
	import EnvelopeSimple from 'phosphor-svelte/lib/EnvelopeSimple';
	import Plus from 'phosphor-svelte/lib/Plus';
	import Trash from 'phosphor-svelte/lib/Trash';
	import PencilSimple from 'phosphor-svelte/lib/PencilSimple';
	import ArrowUp from 'phosphor-svelte/lib/ArrowUp';
	import ArrowDown from 'phosphor-svelte/lib/ArrowDown';
	import Link from 'phosphor-svelte/lib/Link';
	import UploadSimple from 'phosphor-svelte/lib/UploadSimple';
	import User from 'phosphor-svelte/lib/User';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Textarea from '$components/ui/Textarea.svelte';
	import Select from '$components/ui/Select.svelte';
	import Tabs from '$components/ui/Tabs.svelte';
	import Switch from '$components/ui/Switch.svelte';
	import Alert from '$components/ui/Alert.svelte';
	import Modal from '$components/ui/Modal.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import SocialIcon from '$components/SocialIcon.svelte';
	import ImageCropModal from '$components/admin/ImageCropModal.svelte';
	import { SOCIAL_ICON_OPTIONS, getSocialIcon } from '$lib/config/social-icons';
	import { getSupabase } from '$lib/supabase';
	import { studioConfig } from '$lib/config/studio.config';
	import { studioFeatures } from '$lib/stores/studioFeatures.svelte';
	import { uploadStudioImage, removeStudioMedia } from '$lib/utils/image';
	import { toast } from '$lib/stores/toast.svelte';
	import { confirmDialog } from '$lib/stores/confirm.svelte';
	import type { StudioSettings, SocialLink, CurrencyCode } from '$types/studio';

	interface EditableSocial {
		id: string;
		icon: string;
		label: string;
		handle: string;
		url: string;
	}

	let studioName = $state(studioConfig.name);
	let taglineEn = $state('');
	let taglineMy = $state('');
	let aboutEn = $state('');
	let aboutMy = $state('');
	let artistNameEn = $state('');
	let artistNameMy = $state('');
	let artistAvatarUrl = $state('');
	let artistBioEn = $state('');
	let artistBioMy = $state('');
	let defaultCurrency = $state<CurrencyCode>('MMK');
	let uploadedAvatars: string[] = [];
	let avatarCropFile = $state<File | null>(null);
	let avatarCropOpen = $state(false);
	let avatarUploading = $state(false);
	let email = $state('');
	let socials = $state<EditableSocial[]>([]);
	let enableStudio = $state(true);
	let enableGallery = $state(true);
	let enableLab = $state(true);
	let enableProducts = $state(false);
	let saving = $state(false);
	let loadState = $state<'loading' | 'ready' | 'error'>('loading');
	let sectionTab = $state<'studio' | 'artist' | 'socials' | 'display'>('studio');
	let studioLangTab = $state<'en' | 'my'>('en');
	let artistLangTab = $state<'en' | 'my'>('en');
	let formSubmitted = $state(false);
	let emailTouched = $state(false);

	const sectionTabs = [
		{ id: 'studio', label: 'Studio' },
		{ id: 'artist', label: 'Artist' },
		{ id: 'socials', label: 'Contact & Socials' },
		{ id: 'display', label: 'Display' }
	];

	// Social Modal state
	let socialModalOpen = $state(false);
	let editingSocialIndex = $state<number | null>(null);
	let draftIcon = $state('instagram');
	let draftLabel = $state('Instagram');
	let draftHandle = $state('');
	let draftUrl = $state('');
	let socialSubmitted = $state(false);
	let socialUrlTouched = $state(false);

	const studioEnEmpty = $derived([taglineEn, aboutEn].filter((v) => !v.trim()).length);
	const studioMyEmpty = $derived([taglineMy, aboutMy].filter((v) => !v.trim()).length);
	const studioLangTabs = $derived([
		{ id: 'en', label: studioEnEmpty > 0 ? `English (${studioEnEmpty} empty)` : 'English' },
		{ id: 'my', label: studioMyEmpty > 0 ? `မြန်မာ (${studioMyEmpty} empty)` : 'မြန်မာ' }
	]);

	const artistEnEmpty = $derived([artistNameEn, artistBioEn].filter((v) => !v.trim()).length);
	const artistMyEmpty = $derived([artistNameMy, artistBioMy].filter((v) => !v.trim()).length);
	const artistLangTabs = $derived([
		{ id: 'en', label: artistEnEmpty > 0 ? `English (${artistEnEmpty} empty)` : 'English' },
		{ id: 'my', label: artistMyEmpty > 0 ? `မြန်မာ (${artistMyEmpty} empty)` : 'မြန်မာ' }
	]);

	const emailError = $derived.by(() => {
		const trimmed = email.trim();
		if (!trimmed) return '';
		if ((emailTouched || formSubmitted) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
			return 'Please enter a valid email address.';
		}
		return '';
	});

	const emailState = $derived(
		emailError ? 'danger' : emailTouched && email.trim() ? 'success' : 'default'
	);

	const socialUrlError = $derived.by(() => {
		if (!socialUrlTouched && !socialSubmitted) return '';
		const trimmed = draftUrl.trim();
		if (!trimmed) return 'Link URL is required.';
		if (/\s/.test(trimmed) || !trimmed.includes('.')) {
			return 'Enter a valid link URL (e.g. https://instagram.com/padaukstudio).';
		}
		return '';
	});

	const socialUrlState = $derived(
		socialUrlError ? 'danger' : socialUrlTouched && draftUrl.trim() ? 'success' : 'default'
	);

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
		artistNameEn = row.artist_name_en || '';
		artistNameMy = row.artist_name_my || '';
		artistAvatarUrl = row.artist_avatar_url || '';
		uploadedAvatars = artistAvatarUrl ? [artistAvatarUrl] : [];
		artistBioEn = row.artist_bio_en || '';
		artistBioMy = row.artist_bio_my || '';
		defaultCurrency = row.default_currency === 'USD' ? 'USD' : 'MMK';
		email = row.email || '';
		enableStudio = row.enable_studio ?? true;
		enableGallery = row.enable_gallery ?? true;
		enableLab = row.enable_lab ?? true;
		enableProducts = Boolean(row.enable_products);
		studioFeatures.setFlags({ enableLab, enableProducts });

		socials = (row.socials ?? []).map((s) => {
			const iconKey = s.icon || s.platform || 'globe';
			const meta = getSocialIcon(iconKey);
			return {
				id: s.id || crypto.randomUUID(),
				icon: meta.id,
				label: s.label || meta.name,
				handle: s.handle || '',
				url: s.url || ''
			};
		});
		loadState = 'ready';
	}

	function openAddSocialModal() {
		editingSocialIndex = null;
		draftIcon = 'instagram';
		draftLabel = 'Instagram';
		draftHandle = '';
		draftUrl = '';
		socialSubmitted = false;
		socialUrlTouched = false;
		socialModalOpen = true;
	}

	function openEditSocialModal(index: number) {
		const target = socials[index];
		if (!target) return;
		editingSocialIndex = index;
		draftIcon = target.icon;
		draftLabel = target.label;
		draftHandle = target.handle;
		draftUrl = target.url;
		socialSubmitted = false;
		socialUrlTouched = false;
		socialModalOpen = true;
	}

	function closeSocialModal() {
		socialModalOpen = false;
		editingSocialIndex = null;
		socialSubmitted = false;
		socialUrlTouched = false;
	}

	function selectDraftIcon(iconId: string) {
		const prevMeta = getSocialIcon(draftIcon);
		const nextMeta = getSocialIcon(iconId);
		const currentLabel = draftLabel.trim();
		const shouldAutoRename = !currentLabel || currentLabel === prevMeta.name;

		draftIcon = nextMeta.id;
		if (shouldAutoRename) {
			draftLabel = nextMeta.name;
		}
	}

	function handleSaveSocialModal(e: SubmitEvent) {
		e.preventDefault();
		socialSubmitted = true;

		if (!draftUrl.trim() || socialUrlError) {
			toast.warning('Please enter a valid link URL.');
			return;
		}

		const rawUrl = draftUrl.trim();
		const normalizedUrl = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
		const nextItem: EditableSocial = {
			id: editingSocialIndex !== null ? socials[editingSocialIndex].id : crypto.randomUUID(),
			icon: draftIcon,
			label: draftLabel.trim() || getSocialIcon(draftIcon).name,
			handle: draftHandle.trim(),
			url: normalizedUrl
		};

		if (editingSocialIndex !== null) {
			const copy = [...socials];
			copy[editingSocialIndex] = nextItem;
			socials = copy;
			toast.info('Social link updated — click Save Settings to save.');
		} else {
			socials = [...socials, nextItem];
			toast.info('Social link added — click Save Settings to save.');
		}

		closeSocialModal();
	}

	function moveSocial(index: number, direction: -1 | 1) {
		const target = index + direction;
		if (target < 0 || target >= socials.length) return;
		const copy = [...socials];
		[copy[index], copy[target]] = [copy[target], copy[index]];
		socials = copy;
	}

	async function removeSocial(index: number) {
		const target = socials[index];
		if (!target) return;
		const confirmed = await confirmDialog.ask({
			title: 'Remove social link?',
			message: `Remove "${target.label}" from your studio social links? Remember to click Save Settings afterward.`,
			confirmText: 'Remove link',
			tone: 'danger'
		});
		if (!confirmed) return;

		socials = socials.filter((_, i) => i !== index);
		if (editingSocialIndex === index) {
			closeSocialModal();
		}
		toast.info('Link removed — click Save Settings to save.');
	}

	function handleAvatarSelect(e: Event) {
		const input = e.currentTarget as HTMLInputElement;
		const file = input.files?.[0];
		if (!file) return;
		input.value = '';
		if (!file.type.startsWith('image/')) {
			toast.warning('Please select an image file.');
			return;
		}
		avatarCropFile = file;
		avatarCropOpen = true;
	}

	async function handleAvatarCropped(croppedFile: File) {
		avatarUploading = true;
		try {
			const uploaded = await uploadStudioImage(croppedFile, 'misc', 800);
			artistAvatarUrl = uploaded.url;
			uploadedAvatars.push(uploaded.url);
			avatarCropOpen = false;
			avatarCropFile = null;
			toast.info('Profile photo uploaded — click Save Settings to save.');
		} catch (err) {
			toast.error(err instanceof Error ? err.message : 'Upload failed');
		} finally {
			avatarUploading = false;
		}
	}

	function handleAvatarCropCancel() {
		avatarCropOpen = false;
		avatarCropFile = null;
	}

	function removeAvatar() {
		artistAvatarUrl = '';
		toast.info('Profile photo removed — click Save Settings to save.');
	}

	async function handleSave(e: SubmitEvent) {
		e.preventDefault();
		formSubmitted = true;

		if (emailError) {
			sectionTab = 'socials';
			toast.warning('Please fix the contact email before saving.');
			return;
		}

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

		const ownedAvatars = [...uploadedAvatars];
		const { error } = await supabase.from('studio_settings').upsert({
			id: 'default',
			studio_name: studioName.trim() || studioConfig.name,
			tagline_en: taglineEn.trim(),
			tagline_my: taglineMy.trim(),
			about_en: aboutEn.trim(),
			about_my: aboutMy.trim(),
			artist_name_en: artistNameEn.trim(),
			artist_name_my: artistNameMy.trim(),
			artist_avatar_url: artistAvatarUrl.trim(),
			artist_bio_en: artistBioEn.trim(),
			artist_bio_my: artistBioMy.trim(),
			default_currency: defaultCurrency,
			email: email.trim(),
			socials: cleanedSocials,
			enable_studio: enableStudio,
			enable_gallery: enableGallery,
			enable_lab: enableLab,
			enable_products: enableProducts,
			updated_at: new Date().toISOString()
		});

		saving = false;
		if (error) {
			toast.error(error.message);
			return;
		}
		studioFeatures.setFlags({ enableLab, enableProducts });
		uploadedAvatars = artistAvatarUrl ? [artistAvatarUrl] : [];
		const staleAvatars = ownedAvatars.filter((u) => u && u !== artistAvatarUrl);
		if (staleAvatars.length > 0) {
			await removeStudioMedia(staleAvatars);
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
		<div class="settings-skeleton">
			<Skeleton height="3.2rem" radius="var(--radius-md)" />
			<Skeleton height="3.2rem" radius="var(--radius-md)" />
			<Skeleton height="7.5rem" radius="var(--radius-md)" />
			<Skeleton height="3.2rem" radius="var(--radius-md)" />
		</div>
	{:else if loadState === 'error'}
		<Alert tone="danger" title="Could not load saved settings">
			Check your connection or Supabase permissions before editing so existing values are not overwritten.
			{#snippet action()}
				<Button variant="secondary" size="sm" onclick={loadSettings}>Try again</Button>
			{/snippet}
		</Alert>
	{:else}
		<form class="settings-form" novalidate onsubmit={handleSave}>
			<Tabs items={sectionTabs} bind:active={sectionTab} variant="underline" />

			{#if sectionTab === 'studio'}
				<div class="tab-panel">
					<div class="grid-2">
						<Input label="Studio Name" bind:value={studioName} placeholder={studioConfig.name} />

						<Select
							label="Default Currency"
							bind:value={defaultCurrency}
							options={[
								{ value: 'MMK', label: 'MMK (Myanmar Kyat)' },
								{ value: 'USD', label: 'USD (US Dollar)' }
							]}
						/>
					</div>

					<Tabs items={studioLangTabs} bind:active={studioLangTab} variant="pill" />

					{#if studioLangTab === 'en'}
						<div class="lang-fields">
							<Input label="Tagline" bind:value={taglineEn} placeholder="Independent art studio & creative lab" />
							<Textarea label="About Studio" bind:value={aboutEn} rows={4} maxlength={1000} showCount />
						</div>
					{:else}
						<div class="lang-fields" lang="my">
							<Input label="စာတန်းတို (မြန်မာ)" bind:value={taglineMy} placeholder="တစ်ကိုယ်တော် ပန်းချီစတူဒီယို" />
							<Textarea label="စတူဒီယိုအကြောင်း (မြန်မာ)" bind:value={aboutMy} rows={4} maxlength={1000} showCount />
						</div>
					{/if}
				</div>
			{:else if sectionTab === 'artist'}
				<div class="tab-panel">
					<section class="artist-avatar-card">
						<div class="artist-avatar-preview">
							{#if artistAvatarUrl}
								<img src={artistAvatarUrl} alt={artistNameEn || 'Artist profile'} />
							{:else}
								<User size={28} />
							{/if}
						</div>
						<div class="artist-avatar-meta">
							<h2>Artist Profile Photo</h2>
							<p>1:1 square portrait shown on your About page.</p>
							<div class="artist-avatar-actions">
								<label class="avatar-upload-btn">
									<UploadSimple size={15} weight="bold" />
									<span>{artistAvatarUrl ? 'Change Photo' : 'Upload Photo'}</span>
									<input
										type="file"
										accept="image/*"
										class="sr-only-input"
										disabled={avatarUploading}
										onchange={handleAvatarSelect}
									/>
								</label>
								{#if artistAvatarUrl}
									<Button variant="ghost" size="sm" onclick={removeAvatar}>Remove</Button>
								{/if}
							</div>
						</div>
					</section>

					<Tabs items={artistLangTabs} bind:active={artistLangTab} variant="pill" />

					{#if artistLangTab === 'en'}
						<div class="lang-fields">
							<Input label="Artist Name" bind:value={artistNameEn} placeholder="Artist MHK" />
							<Textarea label="Artist Bio" bind:value={artistBioEn} rows={3} maxlength={800} showCount />
						</div>
					{:else}
						<div class="lang-fields" lang="my">
							<Input label="Artist အမည် (မြန်မာ)" bind:value={artistNameMy} placeholder="Artist MHK" />
							<Textarea label="Artist အကြောင်း (မြန်မာ)" bind:value={artistBioMy} rows={3} maxlength={800} showCount />
						</div>
					{/if}
				</div>
			{:else if sectionTab === 'socials'}
				<div class="tab-panel">
					<Input
						label="Contact Email"
						type="email"
						bind:value={email}
						placeholder="hello@studio.com"
						state={emailState}
						message={emailError}
						onblur={() => (emailTouched = true)}
					>
						{#snippet leading()}
							<EnvelopeSimple size={18} />
						{/snippet}
					</Input>

					<section class="socials-section">
						<div class="socials-head">
							<div>
								<h2>Social Links</h2>
								<p>Choose any Phosphor icon, set a display name, and order how they appear on About.</p>
							</div>
							<Button variant="secondary" size="sm" onclick={openAddSocialModal}>
								<Plus size={15} weight="bold" />
								<span>Add Link</span>
							</Button>
						</div>

						{#if socials.length > 0}
							<ul class="social-list">
								{#each socials as social, idx (social.id)}
									<li class="social-row">
										<div class="social-row__identity">
											<span class="social-row__icon" aria-hidden="true">
												<SocialIcon icon={social.icon} size={18} />
											</span>
											<div class="social-row__meta">
												<strong>{social.label}</strong>
												<span>{social.handle || social.url}</span>
											</div>
										</div>

										<div class="social-row__controls">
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
												ariaLabel="Edit social link"
												onclick={() => openEditSocialModal(idx)}
											>
												<PencilSimple size={14} />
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
									</li>
								{/each}
							</ul>
						{:else}
							<div class="socials-empty">
								<p>No social links added yet.</p>
								<Button variant="secondary" size="sm" onclick={openAddSocialModal}>
									<Plus size={15} weight="bold" />
									<span>Add First Social Link</span>
								</Button>
							</div>
						{/if}
					</section>
				</div>
			{:else}
				<div class="tab-panel">
					<div class="settings-toggle-card">
						<div class="settings-toggle-item">
							<Switch
								label="Enable Home Studio (3D Room)"
								description="Allow visitors to explore the interactive 3D Home Studio apartment."
								bind:checked={enableStudio}
							/>
						</div>
						<div class="settings-toggle-item">
							<Switch
								label="Enable 3D Gallery Hall"
								description="Allow visitors to walk through the curved 3D Gallery Hall."
								bind:checked={enableGallery}
							/>
						</div>
						<div class="settings-toggle-item">
							<Switch
								label="Enable Lab section"
								description="Show or hide the Lab tab in Admin and public navigation."
								bind:checked={enableLab}
							/>
						</div>
						<div class="settings-toggle-item">
							<Switch
								label="Enable Products section"
								description="Show or hide the Products tab and route in Admin and public navigation."
								bind:checked={enableProducts}
							/>
						</div>
					</div>
				</div>
			{/if}

			<div class="form-actions">
				<Button type="submit" variant="primary" loading={saving}>Save Settings</Button>
			</div>
		</form>
	{/if}
</div>

<Modal
	bind:open={socialModalOpen}
	size="md"
	title={editingSocialIndex !== null ? 'Edit Social Link' : 'Add Social Link'}
	subtitle="Pick a Phosphor icon and paste your profile or website link."
>
	<form id="social-modal-form" class="social-modal-form" novalidate onsubmit={handleSaveSocialModal}>
		<div class="picker-wrap">
			<span class="picker-label">Platform Icon</span>
			<div class="icon-picker" role="listbox" aria-label="Choose social icon">
				{#each SOCIAL_ICON_OPTIONS as opt (opt.id)}
					<button
						type="button"
						role="option"
						aria-selected={draftIcon === opt.id}
						class={['icon-opt', draftIcon === opt.id && 'icon-opt--active']}
						onclick={() => selectDraftIcon(opt.id)}
						title={opt.name}
					>
						<opt.component size={18} />
						<span>{opt.name}</span>
					</button>
				{/each}
			</div>
		</div>

		<div class="social-fields">
			<Input label="Display Name" bind:value={draftLabel} placeholder={getSocialIcon(draftIcon).name} />
			<Input label="Handle / Subtitle" hint="Optional" bind:value={draftHandle} placeholder="@padaukstudio" />
		</div>

		<Input
			label="Link URL"
			type="url"
			required
			bind:value={draftUrl}
			placeholder={getSocialIcon(draftIcon).placeholder}
			state={socialUrlState}
			message={socialUrlError || (socialUrlState === 'success' ? 'Valid URL' : '')}
			onblur={() => (socialUrlTouched = true)}
		>
			{#snippet leading()}
				<Link size={17} />
			{/snippet}
		</Input>
	</form>

	{#snippet footer()}
		<div class="modal-footer-left">
			{#if editingSocialIndex !== null}
				<Button
					variant="danger"
					size="sm"
					onclick={() => editingSocialIndex !== null && removeSocial(editingSocialIndex)}
				>
					<Trash size={15} />
					<span>Remove</span>
				</Button>
			{/if}
		</div>
		<div class="modal-footer-right">
			<Button variant="ghost" size="sm" onclick={closeSocialModal}>Cancel</Button>
			<Button
				variant="primary"
				size="sm"
				onclick={() => {
					const form = document.getElementById('social-modal-form') as HTMLFormElement | null;
					form?.requestSubmit();
				}}
			>
				{editingSocialIndex !== null ? 'Update Link' : 'Add Link'}
			</Button>
		</div>
	{/snippet}
</Modal>

<ImageCropModal
	bind:open={avatarCropOpen}
	file={avatarCropFile}
	lockedAspect="1:1"
	confirmLabel="Crop & Upload"
	busy={avatarUploading}
	onconfirm={handleAvatarCropped}
	oncancel={handleAvatarCropCancel}
/>

<style>
	.settings-page {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.settings-skeleton {
		display: flex;
		flex-direction: column;
		gap: 1rem;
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
		padding: 0;
		border-radius: 0;
		background-color: transparent;
		border: none;
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}

	@media (min-width: 768px) {
		.settings-form {
			padding: 1.4rem;
			border-radius: var(--radius-lg);
			background-color: var(--bg-surface);
			border: 1px solid var(--border-default);
		}
	}

	.grid-2 {
		display: grid;
		grid-template-columns: 1fr;
		gap: 0.9rem;
	}

	@media (min-width: 640px) {
		.grid-2 {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.tab-panel {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
	}

	.form-actions {
		display: flex;
		align-items: center;
		padding-top: 1.4rem;
		border-top: 1px solid var(--border-subtle);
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
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.6rem;
	}

	.social-row {
		display: flex;
		flex-direction: column;
		align-items: stretch;
		gap: 0.7rem;
		padding: 0.85rem 0.95rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-base);
		border: 1px solid var(--border-subtle);
	}

	.social-row__identity {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		min-width: 0;
		flex: 1;
	}

	.social-row__icon {
		width: 36px;
		height: 36px;
		border-radius: var(--radius-sm);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		color: var(--color-primary);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;
	}

	.social-row__meta {
		display: flex;
		flex-direction: column;
		min-width: 0;
		flex: 1;
	}

	.social-row__meta strong {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.social-row__meta span {
		font-size: var(--text-xs);
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.social-row__controls {
		display: flex;
		align-items: center;
		justify-content: flex-end;
		gap: 0.5rem;
		flex-shrink: 0;
		padding-top: 0.65rem;
		border-top: 1px solid var(--border-subtle);
	}

	@media (min-width: 640px) {
		.social-row {
			flex-direction: row;
			align-items: center;
			justify-content: space-between;
			gap: 0.75rem;
			padding: 0.75rem 0.95rem;
		}

		.social-row__controls {
			padding-top: 0;
			border-top: none;
			gap: 0.55rem;
		}
	}

	.socials-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.75rem;
		padding: 1.5rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-base);
		border: 1px dashed var(--border-default);
		color: var(--text-muted);
		font-size: var(--text-sm);
	}

	.settings-toggle-card {
		display: flex;
		flex-direction: column;
		padding: 0.25rem 0;
		border-radius: var(--radius-md);
		background-color: transparent;
		border: none;
	}

	.settings-toggle-item {
		padding: 1rem 0;
	}

	.settings-toggle-item + .settings-toggle-item {
		border-top: 1px solid var(--border-subtle);
	}

	@media (min-width: 768px) {
		.settings-toggle-card {
			padding: 0.25rem 1.1rem;
			background-color: var(--bg-base);
			border: 1px solid var(--border-subtle);
		}
	}

	.social-modal-form {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.picker-wrap {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}

	.picker-label {
		font-size: var(--text-sm);
		font-weight: 500;
		color: var(--text-muted);
		padding-left: 0.15rem;
	}

	.icon-picker {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(112px, 1fr));
		gap: 0.4rem;
		padding: 0.65rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		max-height: 210px;
		overflow-y: auto;
	}

	.icon-opt {
		display: inline-flex;
		align-items: center;
		gap: 0.45rem;
		min-height: 36px;
		padding: 0.4rem 0.6rem;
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

	.modal-footer-left,
	.modal-footer-right {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.artist-avatar-card {
		display: flex;
		align-items: center;
		gap: 1.15rem;
		padding: 1rem 1.15rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-base);
		border: 1px solid var(--border-subtle);
	}

	.artist-avatar-preview {
		width: 76px;
		height: 76px;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		overflow: hidden;
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--text-muted);
	}

	.artist-avatar-preview img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.artist-avatar-meta {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
		min-width: 0;
	}

	.artist-avatar-meta h2 {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
	}

	.artist-avatar-meta p {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.artist-avatar-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.5rem;
		margin-top: 0.35rem;
	}

	.avatar-upload-btn {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		min-height: 34px;
		padding: 0 0.85rem;
		border-radius: var(--radius-sm);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		color: var(--text-primary);
		font-size: var(--text-xs);
		font-weight: 600;
		cursor: pointer;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			background-color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--color-primary);
			background-color: var(--bg-elevated);
		}
	}

	.sr-only-input {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		border: 0;
	}
</style>
