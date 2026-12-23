<script lang="ts">
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import EnvelopeSimple from 'phosphor-svelte/lib/EnvelopeSimple';
	import SocialIcon from '$components/SocialIcon.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import { getSocialIcon } from '$lib/config/social-icons';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { getSupabase, isSupabaseConfigured } from '$lib/supabase';
	import { network } from '$lib/stores/network.svelte';
	import type { StudioSettings } from '$types/studio';

	let settings = $state<StudioSettings | null>(null);
	let loading = $state(isSupabaseConfigured());

	$effect(() => {
		void network.reconnectCount;
		loadSettings();
	});

	async function loadSettings() {
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}
		loading = true;
		try {
			const { data } = await supabase.from('studio_settings').select('*').eq('id', 'default').maybeSingle();
			settings = (data as StudioSettings) ?? null;
		} finally {
			loading = false;
		}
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

	{#if loading}
		<div class="about__skeleton">
			<Skeleton height="128px" radius="var(--radius-lg)" />
			<Skeleton height="112px" radius="var(--radius-md)" />
		</div>
	{:else}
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

				{#each settings.socials ?? [] as social (social.id ?? social.url)}
					<a href={social.url} target="_blank" rel="noopener noreferrer" class="link-row">
						<span class="link-row__left">
							<span class="link-row__icon">
								<SocialIcon icon={social.icon || social.platform} size={19} />
							</span>
							<strong class="platform">{social.label || getSocialIcon(social.icon || social.platform).name}</strong>
							{#if social.handle}
								<span class="handle">{social.handle}</span>
							{/if}
						</span>
						<ArrowUpRight size={16} />
					</a>
				{/each}
			</section>
		{/if}
	{/if}
</article>

<style>
	.about {
		width: 100%;
		margin: 0 auto;
		padding: 1.75rem 1rem 3rem;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 1.75rem;
	}

	@media (min-width: 1024px) {
		.about {
			width: 50%;
			min-width: 520px;
			padding: 2rem 0 3.5rem;
		}
	}

	.about__header {
		display: flex;
		flex-direction: column;
		align-items: center;
		text-align: center;
		gap: 0.65rem;
		max-width: 680px;
	}

	.about__title {
		font-size: clamp(1.375rem, 5.4vw, var(--text-3xl));
		font-weight: 700;
	}

	.about__lead {
		font-size: var(--text-base);
		line-height: 1.6;
		color: var(--text-muted);
		max-width: 52ch;
	}

	.about__skeleton {
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 1.75rem;
	}

	.about__card {
		width: 100%;
		padding: 1.75rem;
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		color: var(--text-secondary);
		line-height: 1.75;
		text-align: left;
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
		gap: 0.65rem;
		min-width: 0;
	}

	.link-row__icon {
		display: inline-flex;
		align-items: center;
		color: var(--text-secondary);
	}

	.platform {
		font-weight: 600;
	}

	.handle {
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
