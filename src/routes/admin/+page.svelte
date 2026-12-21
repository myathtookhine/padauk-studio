<script lang="ts">
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import Globe from 'phosphor-svelte/lib/Globe';
	import InstagramLogo from 'phosphor-svelte/lib/InstagramLogo';
	import Sparkle from 'phosphor-svelte/lib/Sparkle';
	import CaretRight from 'phosphor-svelte/lib/CaretRight';
	import BrandLogo from '$components/BrandLogo.svelte';
	import Button from '$components/ui/Button.svelte';
	import Input from '$components/ui/Input.svelte';
	import Textarea from '$components/ui/Textarea.svelte';
	import InputGroup from '$components/ui/InputGroup.svelte';
	import Select from '$components/ui/Select.svelte';
	import Tabs from '$components/ui/Tabs.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';

	let activeTab = $state('artworks');
	let title = $state('');
	let bio = $state('');
	let website = $state('padauk.studio');
	let instagram = $state('');
	let category = $state('painting');

	const tabs = [
		{ id: 'artworks', label: 'Artworks', count: 0 },
		{ id: 'lab', label: 'Lab', count: 0 },
		{ id: 'settings', label: 'Settings' }
	];
</script>

<svelte:head>
	<title>Admin — {studioConfig.name}</title>
</svelte:head>

<div class="admin">
	<header class="admin__topbar">
		<Button href="/" variant="icon" ariaLabel="Back to Studio">
			<ArrowLeft size={18} />
		</Button>
		<BrandLogo variant="white" size="sm" />
		<Button
			variant="secondary"
			size="sm"
			onclick={() => i18n.toggle()}
		>
			{i18n.locale.toUpperCase()}
		</Button>
	</header>

	<section class="admin__intro">
		<h1>{i18n.t.admin.title}</h1>
		<p>{i18n.t.admin.subtitle}</p>
		<div class="admin__actions">
			<Button
				variant="primary"
				fullWidth
				onclick={() => toast.success('Padauk Design System is ready!')}
			>
				{i18n.t.admin.create}
			</Button>
			<Button
				variant="secondary"
				fullWidth
				onclick={() => toast.push('Supabase auth & CRUD will be connected in Phase 2.')}
			>
				{i18n.t.admin.designPreview}
			</Button>
		</div>
	</section>

	<Tabs items={tabs} bind:active={activeTab} variant="underline" />

	{#if activeTab === 'settings'}
		<form
			class="admin__form"
			onsubmit={(e) => {
				e.preventDefault();
				toast.success('Preview form submitted');
			}}
		>
			<Input label="Studio Name" bind:value={title} placeholder="Padauk Studio">
				{#snippet trailing()}
					<CaretRight size={16} weight="bold" />
				{/snippet}
			</Input>

			<Select
				label="Default Category"
				bind:value={category}
				options={[
					{ value: 'painting', label: 'Painting' },
					{ value: 'sketch', label: 'Sketch' },
					{ value: 'digital', label: 'Digital' }
				]}
			/>

			<Textarea
				label="Bio"
				bind:value={bio}
				placeholder="Tell people about Padauk Studio"
				maxlength={240}
				showCount
			/>

			<Input label="Website" bind:value={website} placeholder="padauk.studio">
				{#snippet leading()}
					<Globe size={17} />
				{/snippet}
			</Input>

			<InputGroup label="Socials" hint="Add social handles">
				<Input grouped bind:value={instagram} placeholder="@padaukstudio">
					{#snippet leading()}
						<InstagramLogo size={18} />
					{/snippet}
				</Input>
			</InputGroup>

			<Button type="submit" variant="primary" fullWidth>
				{i18n.t.admin.save}
			</Button>
		</form>
	{:else}
		<div class="admin__empty">
			<EmptyState
				title="Ready for Phase 2 (Supabase)"
				subtitle="Connect your Supabase project to manage artworks, categories, and lab showcases here."
			>
				{#snippet icon()}
					<Sparkle size={26} weight="duotone" />
				{/snippet}
				{#snippet action()}
					<Button variant="secondary" onclick={() => (activeTab = 'settings')}>
						Inspect Form Design System
					</Button>
				{/snippet}
			</EmptyState>
		</div>
	{/if}
</div>

<style>
	.admin {
		max-width: 560px;
		margin: 0 auto;
		padding: 1.25rem 1.25rem 3rem;
		display: flex;
		flex-direction: column;
		gap: 1.5rem;
	}

	.admin__topbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
	}

	.admin__intro {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.admin__intro h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
	}

	.admin__intro p {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.admin__actions {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 0.75rem;
		margin-top: 0.75rem;
	}

	.admin__form {
		display: flex;
		flex-direction: column;
		gap: 1.15rem;
	}

	.admin__empty {
		margin-top: 0.25rem;
	}
</style>
