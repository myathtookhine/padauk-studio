<script lang="ts">
	import Copy from 'phosphor-svelte/lib/Copy';
	import Check from 'phosphor-svelte/lib/Check';
	import FacebookLogo from 'phosphor-svelte/lib/FacebookLogo';
	import TelegramLogo from 'phosphor-svelte/lib/TelegramLogo';
	import XLogo from 'phosphor-svelte/lib/XLogo';
	import EnvelopeSimple from 'phosphor-svelte/lib/EnvelopeSimple';
	import Export from 'phosphor-svelte/lib/Export';
	import Modal from '$components/ui/Modal.svelte';
	import Button from '$components/ui/Button.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { toast } from '$lib/stores/toast.svelte';

	interface Props {
		open: boolean;
		title: string;
		text: string;
		url: string;
		imageUrl?: string;
		canNativeShare?: boolean;
		onNativeShare?: () => void;
	}

	let {
		open = $bindable(false),
		title,
		text,
		url,
		imageUrl = '',
		canNativeShare = false,
		onNativeShare
	}: Props = $props();

	let copied = $state(false);
	let copyTimer: ReturnType<typeof setTimeout> | null = null;

	const encodedUrl = $derived(encodeURIComponent(url));
	const encodedText = $derived(encodeURIComponent(text));
	const encodedSubject = $derived(encodeURIComponent(title));
	const encodedMailBody = $derived(encodeURIComponent(`${text}\n${url}`));

	$effect(() => {
		if (!open) {
			copied = false;
			if (copyTimer) {
				clearTimeout(copyTimer);
				copyTimer = null;
			}
		}
	});

	async function copyUrl() {
		try {
			if (navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(url);
			} else {
				const input = document.createElement('input');
				input.value = url;
				document.body.appendChild(input);
				input.select();
				document.execCommand('copy');
				document.body.removeChild(input);
			}
			copied = true;
			toast.success(i18n.t.gallery.linkCopied);
			if (copyTimer) clearTimeout(copyTimer);
			copyTimer = setTimeout(() => {
				copied = false;
			}, 2200);
		} catch {
			toast.error(i18n.t.gallery.copyFailed);
		}
	}
</script>

<Modal bind:open title={i18n.t.gallery.shareArtwork} size="sm">
	<div class="share-preview">
		{#if imageUrl}
			<img src={imageUrl} alt={title} class="share-preview__thumb" />
		{/if}
		<div class="share-preview__info">
			<strong class="share-preview__title">{title}</strong>
			<span class="share-preview__url">{url}</span>
		</div>
	</div>

	<div class="copy-row">
		<input
			type="text"
			readonly
			value={url}
			class="copy-row__input"
			aria-label="Share URL"
			onclick={(e) => (e.currentTarget as HTMLInputElement).select()}
		/>
		<Button variant={copied ? 'secondary' : 'primary'} size="sm" onclick={copyUrl}>
			{#if copied}
				<Check size={15} weight="bold" />
				<span>{i18n.t.gallery.copied}</span>
			{:else}
				<Copy size={15} />
				<span>{i18n.t.gallery.copyLink}</span>
			{/if}
		</Button>
	</div>

	<div class="share-grid">
		<a
			href="https://www.facebook.com/sharer/sharer.php?u={encodedUrl}"
			target="_blank"
			rel="noopener noreferrer"
			class="share-tile"
		>
			<FacebookLogo size={20} weight="duotone" />
			<span>Facebook</span>
		</a>

		<a
			href="https://t.me/share/url?url={encodedUrl}&text={encodedText}"
			target="_blank"
			rel="noopener noreferrer"
			class="share-tile"
		>
			<TelegramLogo size={20} weight="duotone" />
			<span>Telegram</span>
		</a>

		<a
			href="https://x.com/intent/tweet?url={encodedUrl}&text={encodedText}"
			target="_blank"
			rel="noopener noreferrer"
			class="share-tile"
		>
			<XLogo size={20} weight="duotone" />
			<span>X</span>
		</a>

		<a href="mailto:?subject={encodedSubject}&body={encodedMailBody}" class="share-tile">
			<EnvelopeSimple size={20} weight="duotone" />
			<span>Email</span>
		</a>
	</div>

	{#if canNativeShare && onNativeShare}
		<Button variant="secondary" size="sm" fullWidth onclick={onNativeShare}>
			<Export size={16} />
			<span>{i18n.t.gallery.moreShareOptions}</span>
		</Button>
	{/if}
</Modal>

<style>
	.share-preview {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.7rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
	}

	.share-preview__thumb {
		width: 48px;
		height: 48px;
		border-radius: var(--radius-xs);
		object-fit: cover;
		flex-shrink: 0;
		background-color: var(--bg-surface);
	}

	.share-preview__info {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}

	.share-preview__title {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.share-preview__url {
		font-size: var(--text-xs);
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.copy-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.copy-row__input {
		flex: 1;
		min-width: 0;
		height: 36px;
		padding: 0 0.75rem;
		border-radius: var(--radius-sm);
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		color: var(--text-secondary);
		font-size: var(--text-xs);
		font-family: ui-monospace, monospace;
		outline: none;

		&:focus {
			border-color: var(--color-primary);
			color: var(--text-primary);
		}
	}

	.share-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.55rem;
	}

	.share-tile {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 0.5rem;
		min-height: 44px;
		padding: 0 0.85rem;
		border-radius: var(--radius-sm);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		color: var(--text-secondary);
		font-size: var(--text-sm);
		font-weight: 500;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
			border-color: var(--border-strong);
			color: var(--text-primary);
		}
	}
</style>
