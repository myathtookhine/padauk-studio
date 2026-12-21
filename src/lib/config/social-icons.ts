import type { Component } from 'svelte';
import InstagramLogo from 'phosphor-svelte/lib/InstagramLogo';
import FacebookLogo from 'phosphor-svelte/lib/FacebookLogo';
import XLogo from 'phosphor-svelte/lib/XLogo';
import ThreadsLogo from 'phosphor-svelte/lib/ThreadsLogo';
import YoutubeLogo from 'phosphor-svelte/lib/YoutubeLogo';
import TiktokLogo from 'phosphor-svelte/lib/TiktokLogo';
import BehanceLogo from 'phosphor-svelte/lib/BehanceLogo';
import DribbbleLogo from 'phosphor-svelte/lib/DribbbleLogo';
import PinterestLogo from 'phosphor-svelte/lib/PinterestLogo';
import GithubLogo from 'phosphor-svelte/lib/GithubLogo';
import LinkedinLogo from 'phosphor-svelte/lib/LinkedinLogo';
import FigmaLogo from 'phosphor-svelte/lib/FigmaLogo';
import CodepenLogo from 'phosphor-svelte/lib/CodepenLogo';
import TelegramLogo from 'phosphor-svelte/lib/TelegramLogo';
import DiscordLogo from 'phosphor-svelte/lib/DiscordLogo';
import MessengerLogo from 'phosphor-svelte/lib/MessengerLogo';
import PatreonLogo from 'phosphor-svelte/lib/PatreonLogo';
import SpotifyLogo from 'phosphor-svelte/lib/SpotifyLogo';
import SoundcloudLogo from 'phosphor-svelte/lib/SoundcloudLogo';
import MediumLogo from 'phosphor-svelte/lib/MediumLogo';
import LinktreeLogo from 'phosphor-svelte/lib/LinktreeLogo';
import Globe from 'phosphor-svelte/lib/Globe';

export interface SocialIconOption {
	id: string;
	name: string;
	placeholder: string;
	component: Component<{ size?: number; weight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone' }>;
}

export const SOCIAL_ICON_OPTIONS: SocialIconOption[] = [
	{ id: 'instagram', name: 'Instagram', placeholder: 'https://instagram.com/username', component: InstagramLogo },
	{ id: 'facebook', name: 'Facebook', placeholder: 'https://facebook.com/page', component: FacebookLogo },
	{ id: 'x', name: 'X', placeholder: 'https://x.com/username', component: XLogo },
	{ id: 'threads', name: 'Threads', placeholder: 'https://threads.net/@username', component: ThreadsLogo },
	{ id: 'youtube', name: 'YouTube', placeholder: 'https://youtube.com/@channel', component: YoutubeLogo },
	{ id: 'tiktok', name: 'TikTok', placeholder: 'https://tiktok.com/@username', component: TiktokLogo },
	{ id: 'behance', name: 'Behance', placeholder: 'https://behance.net/username', component: BehanceLogo },
	{ id: 'dribbble', name: 'Dribbble', placeholder: 'https://dribbble.com/username', component: DribbbleLogo },
	{ id: 'pinterest', name: 'Pinterest', placeholder: 'https://pinterest.com/username', component: PinterestLogo },
	{ id: 'github', name: 'GitHub', placeholder: 'https://github.com/username', component: GithubLogo },
	{ id: 'linkedin', name: 'LinkedIn', placeholder: 'https://linkedin.com/in/username', component: LinkedinLogo },
	{ id: 'figma', name: 'Figma', placeholder: 'https://figma.com/@username', component: FigmaLogo },
	{ id: 'codepen', name: 'CodePen', placeholder: 'https://codepen.io/username', component: CodepenLogo },
	{ id: 'telegram', name: 'Telegram', placeholder: 'https://t.me/username', component: TelegramLogo },
	{ id: 'discord', name: 'Discord', placeholder: 'https://discord.gg/invite', component: DiscordLogo },
	{ id: 'messenger', name: 'Messenger', placeholder: 'https://m.me/username', component: MessengerLogo },
	{ id: 'patreon', name: 'Patreon', placeholder: 'https://patreon.com/username', component: PatreonLogo },
	{ id: 'spotify', name: 'Spotify', placeholder: 'https://open.spotify.com/artist/...', component: SpotifyLogo },
	{ id: 'soundcloud', name: 'SoundCloud', placeholder: 'https://soundcloud.com/username', component: SoundcloudLogo },
	{ id: 'medium', name: 'Medium', placeholder: 'https://medium.com/@username', component: MediumLogo },
	{ id: 'linktree', name: 'Linktree', placeholder: 'https://linktr.ee/username', component: LinktreeLogo },
	{ id: 'globe', name: 'Website', placeholder: 'https://yourwebsite.com', component: Globe }
];

export function getSocialIcon(id?: string): SocialIconOption {
	const key = (id ?? 'globe').toLowerCase();
	return SOCIAL_ICON_OPTIONS.find((opt) => opt.id === key) ?? SOCIAL_ICON_OPTIONS[SOCIAL_ICON_OPTIONS.length - 1];
}
