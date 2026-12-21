<script lang="ts">
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import EnvelopeSimple from 'phosphor-svelte/lib/EnvelopeSimple';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { getSupabase } from '$lib/supabase';
	import type { StudioSettings } from '$types/studio';

	let settings = $state<StudioSettings | null>(null);

	$effect(() => {
		loadSettings();
	});

	async function loadSettings() {
		const supabase = getSupabase();
		if (!supabase) return;
		const { data } = await supabase.from('studio_settings').select('*').eq('id', 'default').maybeSingle();
		settings = (data as StudioSettings) ?? null;
	}

	const tagline = $derived(
		settings
			? i18n.pick(settings.tagline_en, settings.tagline_my) || i18n.t.about.subtitle
			: i18n.t.about.subtitle
	);

	const aboutText = $derived(
		settings && (settings.about_en || settings.about_my)
			? i18n.pick(settings.about_en, settings.about_my)
			: i18n.pick(
					`${studioConfig.name} is a personal art gallery and creative coding lab — archiving original paintings, visual studies, and independent web experiments.`,
					`${studioConfig.name} သည် ကိုယ်ပိုင်ပန်းချီကားများ၊ အနုပညာဖန်တီးမှုများနှင့် အွန်လိုင်းပရောဂျက် စမ်းသပ်ချက်များကို စုစည်းပြသရာ တစ်ကိုယ်တော် စတူဒီယိုဖြစ်ပါသည်။`
				)
	);
</script>

<svelte:head>
	<title>About — {studioConfig.name}</title>
</svelte:head>

<article class="about">
	<header class="about__header">
		<h1 class="about__title">{i18n.t.about.title}</h1>
		<p class="about__lead">{tagline}</p>
	</header>

	<section class="about__card">
		<p>{aboutText}</p>
	</section>

	{#if settings?.email || (settings?.socials && settings.socials.length > 0)}
		<section class="about__links">
			{#if settings.email}
				<a href="mailto:{settings.email}" class="link-row">
					<span class="link-row__left">
						<EnvelopeSimple size={18} />
						<span>{settings.email}</span>
					</span>
					<ArrowUpRight size={16} />
				</a>
			{/if}

			{#each settings.socials ?? [] as social (social.url)}
				<a href={social.url} target="_blank" rel="noopener noreferrer" class="link-row">
					<span class="link-row__left">
						<strong class="platform">{social.platform}</strong>
						<span>{social.handle}</span>
					</span>
					<ArrowUpRight size={16} />
				</a>
			{/each}
		</section>
	{/if}
</article>

<style>
	.about {
		max-width: var(--container-max);
		margin: 0 auto;
		padding: 1.75rem 1rem 3rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.75rem;
	}

	@media (min-width: 1024px) {
		.about {
			padding: 2rem 1.75rem 3.5rem;
		}
	}

	.about__header {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.75rem;
		max-width: 680px;
	}

	.about__title {
		font-size: var(--text-3xl);
		font-weight: 700;
	}

	.about__lead {
		color: var(--text-muted);
		font-size: var(--text-lg);
	}

	.about__card {
		width: 100%;
		padding: 1.75rem;
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		color: var(--text-secondary);
		line-height: 1.75;
		text-align: center;
		white-space: pre-line;
	}

	.about__links {
		width: 100%;
		display: flex;
		flex-direction: column;
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		overflow: hidden;
	}

	.link-row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		padding: 0.95rem 1.15rem;
		color: var(--text-primary);
		font-size: var(--text-sm);
		transition: background-color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
			color: var(--color-primary);
		}
	}

	.link-row + .link-row {
		border-top: 1px solid var(--border-subtle);
	}

	.link-row__left {
		display: inline-flex;
		align-items: center;
		gap: 0.6rem;
	}

	.platform {
		text-transform: capitalize;
		font-weight: 600;
	}
</style>
