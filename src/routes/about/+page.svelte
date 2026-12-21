<script lang="ts">
	import BrandLogo from '$components/BrandLogo.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
</script>

<svelte:head>
	<title>About — {studioConfig.name}</title>
</svelte:head>

<article class="about">
	<header class="about__header">
		<a href="/" aria-label="{studioConfig.name} Home">
			<BrandLogo variant="white" size="lg" />
		</a>
		<h1 class="about__title">{i18n.t.about.title}</h1>
		<p class="about__lead">{i18n.t.about.subtitle}</p>
	</header>

	<section class="about__card">
		<p>
			{i18n.pick(
				'Padauk Studio is a personal art gallery and creative coding lab — archiving original paintings, visual studies, and independent web experiments.',
				'Padauk Studio သည် ကိုယ်ပိုင်ပန်းချီကားများ၊ အနုပညာဖန်တီးမှုများနှင့် အွန်လိုင်းပရောဂျက် စမ်းသပ်ချက်များကို စုစည်းပြသရာ တစ်ကိုယ်တော် စတူဒီယိုဖြစ်ပါသည်။'
			)}
		</p>
	</section>
</article>

<style>
	.about {
		max-width: 720px;
		margin: 0 auto;
		padding: 2rem 1.25rem 3rem;
		display: flex;
		flex-direction: column;
		gap: 2rem;
	}

	.about__header {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
	}

	.about__title {
		margin-top: 1.25rem;
		font-size: var(--text-3xl);
		font-weight: 700;
	}

	.about__lead {
		color: var(--text-muted);
		font-size: var(--text-lg);
	}

	.about__card {
		padding: 1.5rem;
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-lg);
		color: var(--text-secondary);
		line-height: 1.75;
	}
</style>
