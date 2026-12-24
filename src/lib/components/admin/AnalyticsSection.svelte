<script lang="ts">
	import Users from 'phosphor-svelte/lib/Users';
	import Eye from 'phosphor-svelte/lib/Eye';
	import Images from 'phosphor-svelte/lib/Images';
	import CursorClick from 'phosphor-svelte/lib/CursorClick';
	import MagnifyingGlassPlus from 'phosphor-svelte/lib/MagnifyingGlassPlus';
	import MagnifyingGlass from 'phosphor-svelte/lib/MagnifyingGlass';
	import Globe from 'phosphor-svelte/lib/Globe';
	import DeviceMobile from 'phosphor-svelte/lib/DeviceMobile';
	import DeviceTablet from 'phosphor-svelte/lib/DeviceTablet';
	import Desktop from 'phosphor-svelte/lib/Desktop';
	import Television from 'phosphor-svelte/lib/Television';
	import Cpu from 'phosphor-svelte/lib/Cpu';
	import Browser from 'phosphor-svelte/lib/Browser';
	import UserPlus from 'phosphor-svelte/lib/UserPlus';
	import LinkSimple from 'phosphor-svelte/lib/LinkSimple';
	import Flask from 'phosphor-svelte/lib/Flask';
	import Tag from 'phosphor-svelte/lib/Tag';
	import CaretDown from 'phosphor-svelte/lib/CaretDown';
	import ArrowsClockwise from 'phosphor-svelte/lib/ArrowsClockwise';
	import Alert from '$components/ui/Alert.svelte';
	import Badge from '$components/ui/Badge.svelte';
	import Button from '$components/ui/Button.svelte';
	import Modal from '$components/ui/Modal.svelte';
	import Skeleton from '$components/ui/Skeleton.svelte';
	import VisitorsChart, { type DailyTrafficPoint } from '$components/admin/VisitorsChart.svelte';
	import { getSupabase, isSupabaseConfigured } from '$lib/supabase';
	import { isUntitledArtwork } from '$lib/utils/artwork';
	import {
		BROWSER_LABELS,
		DEVICE_LABELS,
		OS_LABELS,
		type BrowserType,
		type DeviceType,
		type OsType
	} from '$lib/utils/device';
	import { isVideoUrl } from '$lib/utils/image';
	import type { ArtworkImage } from '$types/studio';

	export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';

	export interface AnalyticsArtworkMeta {
		id: string;
		title_en: string;
		title_my: string;
		images: ArtworkImage[];
		status: 'published' | 'draft';
	}

	export interface AnalyticsCategoryMeta {
		id: string;
		name_en: string;
		name_my: string;
	}

	export interface AnalyticsLabMeta {
		id: string;
		title_en: string;
		title_my: string;
		cover_url: string;
	}

	interface Props {
		artworks: AnalyticsArtworkMeta[];
		categories: AnalyticsCategoryMeta[];
		labItems: AnalyticsLabMeta[];
	}

	type DailyRow = DailyTrafficPoint;

	interface VisitorTotals {
		total: number;
		new: number;
		returning: number;
	}

	interface BreakdownRow {
		key: string;
		visitors: number;
	}

	interface ReferrerRow {
		referrer: string;
		visits: number;
	}

	interface ArtworkStatRow {
		artwork_id: string;
		views: number;
		lightbox_opens: number;
	}

	interface CategoryStatRow {
		category_id: string;
		clicks: number;
		artwork_views: number;
	}

	interface LabStatRow {
		lab_item_id: string;
		clicks: number;
	}

	interface AnalyticsSummaryPayload {
		daily?: DailyRow[];
		visitors?: VisitorTotals;
		devices?: BreakdownRow[];
		os?: BreakdownRow[];
		browsers?: BreakdownRow[];
		languages?: BreakdownRow[];
		referrers?: ReferrerRow[];
		artworks?: ArtworkStatRow[];
		categories?: CategoryStatRow[];
		lab?: LabStatRow[];
	}

	let { artworks, categories, labItems }: Props = $props();

	const RANGES: Array<{ id: AnalyticsRange; label: string; periodLabel: string; days: number | null }> = [
		{ id: '7d', label: '7D', periodLabel: 'Last 7 days', days: 7 },
		{ id: '30d', label: '30D', periodLabel: 'Last 30 days', days: 30 },
		{ id: '90d', label: '90D', periodLabel: 'Last 90 days', days: 90 },
		{ id: 'all', label: 'All', periodLabel: 'All time', days: null }
	];

	const CARD_TOP_LIMIT = 6;

	let range = $state<AnalyticsRange>('30d');
	let loading = $state(isSupabaseConfigured());
	let migrationMissing = $state(false);
	let loadError = $state<string | null>(null);

	// Collapsible state for the 4 cards below the chart (collapsed by default)
	let openCards = $state({
		artworks: false,
		audience: false,
		categories: false,
		lab: false
	});

	// Modal state for Top Artworks "Show all"
	let artworksModalOpen = $state(false);
	let artworkSearch = $state('');

	let dailyRows = $state<DailyRow[]>([]);
	let visitorTotals = $state<VisitorTotals>({ total: 0, new: 0, returning: 0 });
	let deviceRows = $state<BreakdownRow[]>([]);
	let osRows = $state<BreakdownRow[]>([]);
	let browserRows = $state<BreakdownRow[]>([]);
	let languageRows = $state<BreakdownRow[]>([]);
	let referrerRows = $state<ReferrerRow[]>([]);
	let artworkStatRows = $state<ArtworkStatRow[]>([]);
	let categoryStatRows = $state<CategoryStatRow[]>([]);
	let labStatRows = $state<LabStatRow[]>([]);

	const currentRangeMeta = $derived(RANGES.find((r) => r.id === range) ?? RANGES[1]);

	function toggleCard(key: keyof typeof openCards) {
		openCards[key] = !openCards[key];
	}

	function utcDateIso(offsetDays = 0): string {
		const now = new Date();
		const utc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offsetDays);
		return new Date(utc).toISOString().slice(0, 10);
	}

	function isMissingMigrationError(err: { code?: string; message?: string } | null): boolean {
		if (!err) return false;
		const msg = (err.message ?? '').toLowerCase();
		return (
			err.code === '42P01' ||
			err.code === '42883' ||
			err.code === 'PGRST202' ||
			err.code === 'PGRST205' ||
			msg.includes('get_analytics_summary') ||
			msg.includes('analytics_daily') ||
			msg.includes('could not find the function') ||
			msg.includes('could not find the table')
		);
	}

	$effect(() => {
		const activeRange = range;
		loadAnalytics(activeRange);
	});

	async function loadAnalytics(selectedRange: AnalyticsRange) {
		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			return;
		}

		loading = true;
		loadError = null;
		migrationMissing = false;

		const rangeObj = RANGES.find((r) => r.id === selectedRange);

		try {
			const { data, error } = await supabase.rpc('get_analytics_summary', {
				p_days: rangeObj?.days ?? null
			});

			if (error) {
				if (isMissingMigrationError(error)) {
					migrationMissing = true;
				} else {
					loadError = error.message;
				}
				return;
			}

			const payload = (data as AnalyticsSummaryPayload | null) ?? {};
			dailyRows = Array.isArray(payload.daily) ? payload.daily : [];
			visitorTotals = {
				total: Number(payload.visitors?.total ?? 0),
				new: Number(payload.visitors?.new ?? 0),
				returning: Number(payload.visitors?.returning ?? 0)
			};
			deviceRows = Array.isArray(payload.devices) ? payload.devices : [];
			osRows = Array.isArray(payload.os) ? payload.os : [];
			browserRows = Array.isArray(payload.browsers) ? payload.browsers : [];
			languageRows = Array.isArray(payload.languages) ? payload.languages : [];
			referrerRows = Array.isArray(payload.referrers) ? payload.referrers : [];
			artworkStatRows = Array.isArray(payload.artworks) ? payload.artworks : [];
			categoryStatRows = Array.isArray(payload.categories) ? payload.categories : [];
			labStatRows = Array.isArray(payload.lab) ? payload.lab : [];
		} catch (err) {
			loadError = err instanceof Error ? err.message : 'Failed to load analytics.';
		} finally {
			loading = false;
		}
	}

	const chartPoints = $derived.by((): DailyTrafficPoint[] => {
		const byDay = new Map<string, DailyRow>();
		for (const row of dailyRows) {
			byDay.set(row.day, row);
		}

		const rangeObj = RANGES.find((r) => r.id === range);
		const emptyDay = (day: string): DailyTrafficPoint => ({
			day,
			page_views: 0,
			visitors: 0,
			new_visitors: 0,
			gallery_views: 0,
			artwork_views: 0,
			lab_views: 0,
			about_views: 0
		});

		if (rangeObj?.days) {
			const filled: DailyTrafficPoint[] = [];
			for (let offset = -(rangeObj.days - 1); offset <= 0; offset++) {
				const day = utcDateIso(offset);
				const found = byDay.get(day);
				filled.push(found ?? emptyDay(day));
			}
			return filled;
		}

		if (dailyRows.length === 0) {
			const fallback: DailyTrafficPoint[] = [];
			for (let offset = -13; offset <= 0; offset++) {
				fallback.push(emptyDay(utcDateIso(offset)));
			}
			return fallback;
		}

		const firstDay = new Date(`${dailyRows[0].day}T00:00:00Z`);
		const today = new Date(`${utcDateIso(0)}T00:00:00Z`);
		const totalDays = Math.min(
			365,
			Math.max(7, Math.round((today.getTime() - firstDay.getTime()) / 86_400_000) + 1)
		);

		const filled: DailyTrafficPoint[] = [];
		for (let offset = -(totalDays - 1); offset <= 0; offset++) {
			const day = utcDateIso(offset);
			const found = byDay.get(day);
			filled.push(found ?? emptyDay(day));
		}
		return filled;
	});

	function buildBreakdown(
		rows: BreakdownRow[],
		labels: Record<string, string>,
		limit = 6
	) {
		const filtered = rows
			.filter((r) => r.visitors > 0)
			.sort((a, b) => b.visitors - a.visitors || a.key.localeCompare(b.key));
		const total = filtered.reduce((sum, r) => sum + r.visitors, 0);
		const top = filtered.slice(0, limit);
		const maxVisitors = top[0]?.visitors ?? 0;
		return {
			total,
			items: top.map((r) => ({
				key: r.key,
				label: labels[r.key] ?? r.key,
				visitors: r.visitors,
				pct: total > 0 ? Math.round((r.visitors / total) * 100) : 0,
				barPct: maxVisitors > 0 ? Math.max(6, Math.round((r.visitors / maxVisitors) * 100)) : 0
			}))
		};
	}

	const kpis = $derived.by(() => {
		let pageViews = 0;
		for (const row of dailyRows) {
			pageViews += row.page_views;
		}

		let langEn = 0;
		let langMy = 0;
		for (const row of languageRows) {
			if (row.key === 'en') langEn += row.visitors;
			else if (row.key === 'my') langMy += row.visitors;
		}

		let artworkViews = 0;
		let lightboxOpens = 0;
		for (const row of artworkStatRows) {
			artworkViews += row.views;
			lightboxOpens += row.lightbox_opens;
		}

		let labClicks = 0;
		for (const row of labStatRows) {
			labClicks += row.clicks;
		}

		const visitors = visitorTotals.total;
		const newVisitors = visitorTotals.new;
		const returningVisitors = visitorTotals.returning;
		const nrSum = newVisitors + returningVisitors;
		const langTotal = langEn + langMy;

		return {
			visitors,
			newVisitors,
			returningVisitors,
			newPct: nrSum > 0 ? Math.round((newVisitors / nrSum) * 100) : 0,
			returningPct: nrSum > 0 ? Math.round((returningVisitors / nrSum) * 100) : 0,
			pageViews,
			artworkViews,
			lightboxOpens,
			labClicks,
			langEn,
			langMy,
			langEnPct: langTotal > 0 ? Math.round((langEn / langTotal) * 100) : 0,
			langMyPct: langTotal > 0 ? Math.round((langMy / langTotal) * 100) : 0,
			langTotal
		};
	});

	const deviceBreakdown = $derived(
		buildBreakdown(deviceRows, DEVICE_LABELS as Record<DeviceType, string>, 5)
	);
	const osBreakdown = $derived(
		buildBreakdown(osRows, OS_LABELS as Record<OsType, string>, 6)
	);
	const browserBreakdown = $derived(
		buildBreakdown(browserRows, BROWSER_LABELS as Record<BrowserType, string>, 6)
	);

	// Only artworks with at least 1 view or zoom open in this period
	const topArtworks = $derived.by(() => {
		const artById = new Map<string, AnalyticsArtworkMeta>();
		for (const art of artworks) {
			artById.set(art.id, art);
		}

		const list = artworkStatRows
			.filter((row) => row.views > 0 || row.lightbox_opens > 0)
			.map((row) => {
				const art = artById.get(row.artwork_id);
				if (!art) return null;
				return {
					id: art.id,
					title: isUntitledArtwork(art) ? 'Untitled' : art.title_en,
					titleMy: art.title_my ?? '',
					untitled: isUntitledArtwork(art),
					thumb: art.images?.[0]?.url ?? '',
					views: row.views,
					lightbox: row.lightbox_opens
				};
			})
			.filter((item): item is NonNullable<typeof item> => item !== null)
			.sort((a, b) => b.views - a.views || b.lightbox - a.lightbox);

		const maxViews = list.reduce((max, item) => Math.max(max, item.views), 0);
		return {
			items: list,
			maxViews
		};
	});

	const visibleTopArtworks = $derived(topArtworks.items.slice(0, CARD_TOP_LIMIT));

	const filteredModalArtworks = $derived.by(() => {
		const q = artworkSearch.trim().toLowerCase();
		if (!q) return topArtworks.items;
		return topArtworks.items.filter(
			(item) =>
				item.title.toLowerCase().includes(q) || item.titleMy.toLowerCase().includes(q)
		);
	});

	const topReferrers = $derived.by(() => {
		const sorted = referrerRows
			.filter((r) => r.visits > 0)
			.map((r) => ({ referrer: r.referrer || 'Direct', visits: r.visits }))
			.sort((a, b) => b.visits - a.visits)
			.slice(0, 6);
		const totalVisits = sorted.reduce((sum, r) => sum + r.visits, 0);
		const maxVisits = sorted[0]?.visits ?? 0;
		return {
			items: sorted.map((r) => ({
				...r,
				pct: totalVisits > 0 ? Math.round((r.visits / totalVisits) * 100) : 0,
				barPct: maxVisits > 0 ? Math.max(6, Math.round((r.visits / maxVisits) * 100)) : 0
			})),
			totalVisits
		};
	});

	const hasAudienceData = $derived(
		kpis.visitors > 0 ||
			kpis.langTotal > 0 ||
			deviceBreakdown.items.length > 0 ||
			osBreakdown.items.length > 0 ||
			browserBreakdown.items.length > 0 ||
			topReferrers.items.length > 0
	);

	// Only categories with at least 1 click or artwork view in this period
	const categoryStats = $derived.by(() => {
		const catById = new Map<string, AnalyticsCategoryMeta>();
		for (const cat of categories) {
			catById.set(cat.id, cat);
		}

		const list = categoryStatRows
			.filter((row) => row.clicks > 0 || row.artwork_views > 0)
			.map((row) => {
				const cat = catById.get(row.category_id);
				if (!cat) return null;
				return {
					id: cat.id,
					name: cat.name_en,
					clicks: row.clicks,
					artworkViews: row.artwork_views,
					total: row.clicks + row.artwork_views
				};
			})
			.filter((item): item is NonNullable<typeof item> => item !== null)
			.sort((a, b) => b.total - a.total);

		const maxTotal = list.reduce((max, item) => Math.max(max, item.total), 0);
		return {
			items: list,
			maxTotal
		};
	});

	// Only lab items with at least 1 click in this period
	const labStats = $derived.by(() => {
		const labById = new Map<string, AnalyticsLabMeta>();
		for (const item of labItems) {
			labById.set(item.id, item);
		}

		const list = labStatRows
			.filter((row) => row.clicks > 0)
			.map((row) => {
				const item = labById.get(row.lab_item_id);
				if (!item) return null;
				return {
					id: item.id,
					title: item.title_en,
					coverUrl: item.cover_url,
					isVideo: item.cover_url ? isVideoUrl(item.cover_url) : false,
					clicks: row.clicks
				};
			})
			.filter((item): item is NonNullable<typeof item> => item !== null)
			.sort((a, b) => b.clicks - a.clicks);

		const maxClicks = list.reduce((max, item) => Math.max(max, item.clicks), 0);
		return {
			items: list,
			maxClicks
		};
	});

	function openAllArtworksModal() {
		artworkSearch = '';
		artworksModalOpen = true;
	}
</script>

<section class="analytics-section" aria-labelledby="analytics-heading">
	<div class="analytics-head">
		<div class="analytics-head__title">
			<div class="analytics-head__row">
				<h2 id="analytics-heading">Analytics</h2>
				<Badge tone="neutral">Production only</Badge>
			</div>
			<p>Anonymous visitor traffic, artwork views, category interest, and lab clicks.</p>
		</div>

		<div class="analytics-controls">
			<div class="range-pills" role="group" aria-label="Analytics time range">
				{#each RANGES as opt (opt.id)}
					<button
						type="button"
						class={['range-pill', range === opt.id && 'range-pill--active']}
						aria-pressed={range === opt.id}
						onclick={() => (range = opt.id)}
					>
						{opt.label}
					</button>
				{/each}
			</div>

			<Button
				variant="icon"
				size="sm"
				ariaLabel="Refresh analytics"
				loading={loading}
				onclick={() => loadAnalytics(range)}
			>
				<ArrowsClockwise size={15} weight="bold" />
			</Button>
		</div>
	</div>

	{#if migrationMissing}
		<Alert tone="info" title="Analytics database migration needed">
			Run the analytics migrations in <code class="inline-code">supabase/migrations/</code> (or
			<code class="inline-code">supabase/schema.sql</code> for a fresh setup) in your Supabase SQL
			Editor to enable live production analytics.
		</Alert>
	{:else if loadError}
		<Alert tone="danger" title="Could not load analytics">
			{loadError}
		</Alert>
	{:else if loading}
		<div class="kpi-grid">
			{#each Array(4) as _, idx (idx)}
				<Skeleton height="92px" radius="var(--radius-md)" />
			{/each}
		</div>
		<Skeleton height="290px" radius="var(--radius-lg)" />
		<div class="detail-grid">
			<Skeleton height="220px" radius="var(--radius-lg)" />
			<Skeleton height="220px" radius="var(--radius-lg)" />
		</div>
	{:else}
		<!-- 4 KPI Cards -->
		<div class="kpi-grid">
			<div class="kpi-card">
				<div class="kpi-card__top">
					<span class="kpi-card__label">Visitors</span>
					<span class="kpi-card__icon kpi-card__icon--info"><Users size={16} weight="duotone" /></span>
				</div>
				<span class="kpi-card__value">{kpis.visitors.toLocaleString()}</span>
				<span class="kpi-card__sub">
					{#if kpis.visitors > 0}
						{kpis.newVisitors.toLocaleString()} new · {kpis.returningVisitors.toLocaleString()} returning
					{:else}
						Unique visitors
					{/if}
				</span>
			</div>

			<div class="kpi-card">
				<div class="kpi-card__top">
					<span class="kpi-card__label">Page Views</span>
					<span class="kpi-card__icon"><Eye size={16} weight="duotone" /></span>
				</div>
				<span class="kpi-card__value">{kpis.pageViews.toLocaleString()}</span>
				<span class="kpi-card__sub">Public pages</span>
			</div>

			<div class="kpi-card">
				<div class="kpi-card__top">
					<span class="kpi-card__label">Artwork Views</span>
					<span class="kpi-card__icon"><Images size={16} weight="duotone" /></span>
				</div>
				<span class="kpi-card__value">{kpis.artworkViews.toLocaleString()}</span>
				<span class="kpi-card__sub">{kpis.lightboxOpens.toLocaleString()} fullscreen zoom opens</span>
			</div>

			<div class="kpi-card">
				<div class="kpi-card__top">
					<span class="kpi-card__label">Lab Clicks</span>
					<span class="kpi-card__icon kpi-card__icon--success"><CursorClick size={16} weight="duotone" /></span>
				</div>
				<span class="kpi-card__value">{kpis.labClicks.toLocaleString()}</span>
				<span class="kpi-card__sub">Outbound project visits</span>
			</div>
		</div>

		<!-- Daily Visitors & Page Views Chart -->
		<VisitorsChart points={chartPoints} />

		<!-- Row 1: Top Artworks + Audience Snapshot (Collapsible) -->
		<div class={['detail-grid', !openCards.artworks && !openCards.audience && 'detail-grid--stretch']}>
			<div class="panel">
				<button
					type="button"
					class="panel__trigger"
					aria-expanded={openCards.artworks}
					onclick={() => toggleCard('artworks')}
				>
					<div class="panel__trigger-text">
						<div class="panel__title-row">
							<h3>Top Artworks</h3>
							{#if topArtworks.items.length > 0}
								<span class="panel__count">{topArtworks.items.length}</span>
							{/if}
						</div>
						<p>Detail page views and fullscreen zoom inspections.</p>
					</div>
					<span class={['panel__chevron', openCards.artworks && 'panel__chevron--open']} aria-hidden="true">
						<CaretDown size={16} weight="bold" />
					</span>
				</button>

				{#if openCards.artworks}
					<div class="panel__body">
						{#if topArtworks.items.length === 0}
							<div class="panel-empty">
								<span class="panel-empty__icon" aria-hidden="true">
									<Images size={20} weight="duotone" />
								</span>
								<p class="panel-empty__title">No artwork views yet</p>
								<p class="panel-empty__sub">Viewed artworks for {currentRangeMeta.periodLabel.toLowerCase()} will appear here.</p>
							</div>
						{:else}
							<ul class="ranked-list">
								{#each visibleTopArtworks as item (item.id)}
									<li class="ranked-item">
										<a href="/admin/artworks/{item.id}" class="art-row">
											<div class="art-thumb">
												{#if item.thumb}
													<img src={item.thumb} alt="" loading="lazy" />
												{:else}
													<Images size={16} />
												{/if}
											</div>
											<div class="art-info">
												<div class="art-info__top">
													<span class={['art-title', item.untitled && 'art-title--untitled']}>
														{item.title}
													</span>
													<span class="art-metrics">
														<span class="art-views">{item.views.toLocaleString()}</span>
														{#if item.lightbox > 0}
															<span class="art-zoom" title="Fullscreen zoom opens">
																<MagnifyingGlassPlus size={12} weight="bold" />
																{item.lightbox.toLocaleString()}
															</span>
														{/if}
													</span>
												</div>
												<div class="bar-track">
													<div
														class="bar-fill"
														style:width="{topArtworks.maxViews > 0 && item.views > 0
															? Math.max(4, Math.round((item.views / topArtworks.maxViews) * 100))
															: 0}%"
													></div>
												</div>
											</div>
										</a>
									</li>
								{/each}
							</ul>

							{#if topArtworks.items.length > CARD_TOP_LIMIT}
								<div class="panel__footer">
									<button
										type="button"
										class="panel__toggle"
										onclick={openAllArtworksModal}
									>
										Show all ({topArtworks.items.length})
									</button>
								</div>
							{/if}
						{/if}
					</div>
				{/if}
			</div>

			<div class="panel">
				<button
					type="button"
					class="panel__trigger"
					aria-expanded={openCards.audience}
					onclick={() => toggleCard('audience')}
				>
					<div class="panel__trigger-text">
						<div class="panel__title-row">
							<h3>Audience Snapshot</h3>
						</div>
						<p>Visitors, devices, browsers, and referrers.</p>
					</div>
					<span class={['panel__chevron', openCards.audience && 'panel__chevron--open']} aria-hidden="true">
						<CaretDown size={16} weight="bold" />
					</span>
				</button>

				{#if openCards.audience}
					<div class="panel__body">
						{#if !hasAudienceData}
							<div class="panel-empty">
								<span class="panel-empty__icon" aria-hidden="true">
									<Globe size={20} weight="duotone" />
								</span>
								<p class="panel-empty__title">No audience data yet</p>
								<p class="panel-empty__sub">Visitor devices, OS, browsers, language, and referral breakdowns will appear once visitors arrive.</p>
							</div>
						{:else}
							<div class="snapshot-blocks">
								{#if kpis.newVisitors > 0 || kpis.returningVisitors > 0}
									<div class="split-block">
										<div class="split-block__head">
											<span class="split-block__title">
												<UserPlus size={14} />
												<span>New vs Returning</span>
											</span>
											<span class="split-block__meta">New {kpis.newPct}% · Returning {kpis.returningPct}%</span>
										</div>
										<div class="dual-bar" aria-hidden="true">
											{#if kpis.newVisitors > 0}
												<div class="dual-bar__a" style:width="{kpis.newPct}%"></div>
											{/if}
											{#if kpis.returningVisitors > 0}
												<div class="dual-bar__c" style:width="{kpis.returningPct}%"></div>
											{/if}
										</div>
										<div class="split-block__legend">
											<span><i class="swatch swatch--a"></i>New ({kpis.newVisitors.toLocaleString()})</span>
											<span><i class="swatch swatch--c"></i>Returning ({kpis.returningVisitors.toLocaleString()})</span>
										</div>
									</div>
								{/if}

								{#if deviceBreakdown.items.length > 0}
									<div class="split-block">
										<div class="split-block__head">
											<span class="split-block__title">
												<DeviceMobile size={14} />
												<span>Devices</span>
											</span>
											<span class="split-block__meta">Unique visitors</span>
										</div>

										<ul class="ref-list">
											{#each deviceBreakdown.items as item (item.key)}
												<li class="ref-row">
													<div class="ref-row__top">
														<span class="ref-name ref-name--icon">
															{#if item.key === 'mobile'}
																<DeviceMobile size={13} />
															{:else if item.key === 'tablet'}
																<DeviceTablet size={13} />
															{:else if item.key === 'desktop'}
																<Desktop size={13} />
															{:else if item.key === 'tv'}
																<Television size={13} />
															{:else}
																<Globe size={13} />
															{/if}
															<span>{item.label}</span>
														</span>
														<span class="ref-val">
															<strong>{item.visitors.toLocaleString()}</strong>
															<span>{item.pct}%</span>
														</span>
													</div>
													<div class="bar-track bar-track--slim">
														<div class="bar-fill" style:width="{item.barPct}%"></div>
													</div>
												</li>
											{/each}
										</ul>
									</div>
								{/if}

								{#if osBreakdown.items.length > 0}
									<div class="split-block">
										<div class="split-block__head">
											<span class="split-block__title">
												<Cpu size={14} />
												<span>Operating Systems</span>
											</span>
										</div>

										<ul class="ref-list">
											{#each osBreakdown.items as item (item.key)}
												<li class="ref-row">
													<div class="ref-row__top">
														<span class="ref-name">{item.label}</span>
														<span class="ref-val">
															<strong>{item.visitors.toLocaleString()}</strong>
															<span>{item.pct}%</span>
														</span>
													</div>
													<div class="bar-track bar-track--slim">
														<div class="bar-fill bar-fill--success" style:width="{item.barPct}%"></div>
													</div>
												</li>
											{/each}
										</ul>
									</div>
								{/if}

								{#if browserBreakdown.items.length > 0}
									<div class="split-block">
										<div class="split-block__head">
											<span class="split-block__title">
												<Browser size={14} />
												<span>Browsers</span>
											</span>
										</div>

										<ul class="ref-list">
											{#each browserBreakdown.items as item (item.key)}
												<li class="ref-row">
													<div class="ref-row__top">
														<span class="ref-name">{item.label}</span>
														<span class="ref-val">
															<strong>{item.visitors.toLocaleString()}</strong>
															<span>{item.pct}%</span>
														</span>
													</div>
													<div class="bar-track bar-track--slim">
														<div class="bar-fill bar-fill--info" style:width="{item.barPct}%"></div>
													</div>
												</li>
											{/each}
										</ul>
									</div>
								{/if}

								{#if kpis.langTotal > 0}
									<div class="split-block">
										<div class="split-block__head">
											<span class="split-block__title">
												<Globe size={14} />
												<span>Language</span>
											</span>
											<span class="split-block__meta">EN {kpis.langEnPct}% · MM {kpis.langMyPct}%</span>
										</div>
										<div class="dual-bar" aria-hidden="true">
											{#if kpis.langEn > 0}
												<div class="dual-bar__a" style:width="{kpis.langEnPct}%"></div>
											{/if}
											{#if kpis.langMy > 0}
												<div class="dual-bar__b" style:width="{kpis.langMyPct}%"></div>
											{/if}
										</div>
										<div class="split-block__legend">
											<span><i class="swatch swatch--a"></i>English ({kpis.langEn.toLocaleString()})</span>
											<span><i class="swatch swatch--b"></i>Myanmar ({kpis.langMy.toLocaleString()})</span>
										</div>
									</div>
								{/if}

								{#if topReferrers.items.length > 0}
									<div class="split-block">
										<div class="split-block__head">
											<span class="split-block__title">
												<LinkSimple size={14} />
												<span>Top Referrers</span>
											</span>
										</div>

										<ul class="ref-list">
											{#each topReferrers.items as ref (ref.referrer)}
												<li class="ref-row">
													<div class="ref-row__top">
														<span class="ref-name">{ref.referrer}</span>
														<span class="ref-val">
															<strong>{ref.visits.toLocaleString()}</strong>
															<span>{ref.pct}%</span>
														</span>
													</div>
													<div class="bar-track bar-track--slim">
														<div class="bar-fill bar-fill--info" style:width="{ref.barPct}%"></div>
													</div>
												</li>
											{/each}
										</ul>
									</div>
								{/if}
							</div>
						{/if}
					</div>
				{/if}
			</div>
		</div>

		<!-- Row 2: Category Interest + Lab Project Clicks (Collapsible) -->
		<div class={['detail-grid', !openCards.categories && !openCards.lab && 'detail-grid--stretch']}>
			<div class="panel">
				<button
					type="button"
					class="panel__trigger"
					aria-expanded={openCards.categories}
					onclick={() => toggleCard('categories')}
				>
					<div class="panel__trigger-text">
						<div class="panel__title-row">
							<h3>Category Interest</h3>
							{#if categoryStats.items.length > 0}
								<span class="panel__count">{categoryStats.items.length}</span>
							{/if}
						</div>
						<p>Gallery filter clicks and artwork views per category.</p>
					</div>
					<span class={['panel__chevron', openCards.categories && 'panel__chevron--open']} aria-hidden="true">
						<CaretDown size={16} weight="bold" />
					</span>
				</button>

				{#if openCards.categories}
					<div class="panel__body">
						{#if categoryStats.items.length === 0}
							<div class="panel-empty">
								<span class="panel-empty__icon" aria-hidden="true">
									<Tag size={20} weight="duotone" />
								</span>
								<p class="panel-empty__title">No category activity yet</p>
								<p class="panel-empty__sub">Filter clicks and category views for {currentRangeMeta.periodLabel.toLowerCase()} will appear here.</p>
							</div>
						{:else}
							<div class="mini-legend">
								<span><i class="swatch swatch--a"></i>Filter clicks</span>
								<span><i class="swatch swatch--b"></i>Artwork views</span>
							</div>
							<ul class="ranked-list">
								{#each categoryStats.items as cat (cat.id)}
									<li class="cat-row">
										<div class="cat-row__top">
											<span class="cat-name">{cat.name}</span>
											<span class="cat-meta">
												{cat.clicks.toLocaleString()} clicks · {cat.artworkViews.toLocaleString()} views
											</span>
										</div>
										<div class="bar-track bar-track--stacked">
											{#if categoryStats.maxTotal > 0 && cat.clicks > 0}
												<div
													class="bar-fill"
													style:width="{Math.max(3, Math.round((cat.clicks / categoryStats.maxTotal) * 100))}%"
												></div>
											{/if}
											{#if categoryStats.maxTotal > 0 && cat.artworkViews > 0}
												<div
													class="bar-fill bar-fill--info"
													style:width="{Math.max(3, Math.round((cat.artworkViews / categoryStats.maxTotal) * 100))}%"
												></div>
											{/if}
										</div>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				{/if}
			</div>

			<div class="panel">
				<button
					type="button"
					class="panel__trigger"
					aria-expanded={openCards.lab}
					onclick={() => toggleCard('lab')}
				>
					<div class="panel__trigger-text">
						<div class="panel__title-row">
							<h3>Lab Project Clicks</h3>
							{#if labStats.items.length > 0}
								<span class="panel__count">{labStats.items.length}</span>
							{/if}
						</div>
						<p>Outbound link clicks from your Lab showcase.</p>
					</div>
					<span class={['panel__chevron', openCards.lab && 'panel__chevron--open']} aria-hidden="true">
						<CaretDown size={16} weight="bold" />
					</span>
				</button>

				{#if openCards.lab}
					<div class="panel__body">
						{#if labStats.items.length === 0}
							<div class="panel-empty">
								<span class="panel-empty__icon" aria-hidden="true">
									<Flask size={20} weight="duotone" />
								</span>
								<p class="panel-empty__title">No lab project clicks yet</p>
								<p class="panel-empty__sub">Outbound project visits for {currentRangeMeta.periodLabel.toLowerCase()} will appear here.</p>
							</div>
						{:else}
							<ul class="ranked-list">
								{#each labStats.items as item (item.id)}
									<li class="ranked-item">
										<a href="/admin/lab/{item.id}" class="art-row">
											<div class="art-thumb">
												{#if item.coverUrl && !item.isVideo}
													<img src={item.coverUrl} alt="" loading="lazy" />
												{:else}
													<Flask size={16} />
												{/if}
											</div>
											<div class="art-info">
												<div class="art-info__top">
													<span class="art-title">{item.title}</span>
													<span class="art-views">{item.clicks.toLocaleString()}</span>
												</div>
												<div class="bar-track">
													<div
														class="bar-fill bar-fill--success"
														style:width="{labStats.maxClicks > 0 && item.clicks > 0
															? Math.max(4, Math.round((item.clicks / labStats.maxClicks) * 100))
															: 0}%"
													></div>
												</div>
											</div>
										</a>
									</li>
								{/each}
							</ul>
						{/if}
					</div>
				{/if}
			</div>
		</div>
	{/if}
</section>

<!-- Modal: All Viewed Artworks -->
<Modal
	bind:open={artworksModalOpen}
	title="Top Artworks ({topArtworks.items.length})"
	subtitle="{currentRangeMeta.periodLabel} · Detail page views and fullscreen zoom opens"
	size="md"
>
	{#if topArtworks.items.length > 8}
		<div class="modal-search">
			<MagnifyingGlass size={16} />
			<input
				type="search"
				bind:value={artworkSearch}
				placeholder="Filter artworks by title..."
				aria-label="Filter artworks by title"
			/>
		</div>
	{/if}

	{#if filteredModalArtworks.length === 0}
		<p class="modal-empty">No artworks match "{artworkSearch}".</p>
	{:else}
		<ul class="ranked-list">
			{#each filteredModalArtworks as item, idx (item.id)}
				<li class="ranked-item">
					<a href="/admin/artworks/{item.id}" class="art-row">
						<span class="art-rank">#{idx + 1}</span>
						<div class="art-thumb">
							{#if item.thumb}
								<img src={item.thumb} alt="" loading="lazy" />
							{:else}
								<Images size={16} />
							{/if}
						</div>
						<div class="art-info">
							<div class="art-info__top">
								<span class={['art-title', item.untitled && 'art-title--untitled']}>
									{item.title}
								</span>
								<span class="art-metrics">
									<span class="art-views">{item.views.toLocaleString()}</span>
									{#if item.lightbox > 0}
										<span class="art-zoom" title="Fullscreen zoom opens">
											<MagnifyingGlassPlus size={12} weight="bold" />
											{item.lightbox.toLocaleString()}
										</span>
									{/if}
								</span>
							</div>
							<div class="bar-track">
								<div
									class="bar-fill"
									style:width="{topArtworks.maxViews > 0 && item.views > 0
										? Math.max(4, Math.round((item.views / topArtworks.maxViews) * 100))
										: 0}%"
								></div>
							</div>
						</div>
					</a>
				</li>
			{/each}
		</ul>
	{/if}
</Modal>

<style>
	.analytics-section {
		display: flex;
		flex-direction: column;
		gap: 1rem;
		padding-top: 0.35rem;
	}

	.analytics-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: 0.85rem;
	}

	.analytics-head__title {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}

	.analytics-head__row {
		display: flex;
		align-items: center;
		gap: 0.6rem;
	}

	.analytics-head h2 {
		font-size: var(--text-lg);
		font-weight: 700;
	}

	.analytics-head p {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.analytics-controls {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.range-pills {
		display: inline-flex;
		align-items: center;
		padding: 3px;
		border-radius: var(--radius-sm);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
	}

	.range-pill {
		min-height: 30px;
		padding: 0 0.7rem;
		border-radius: var(--radius-xs);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-muted);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
		}
	}

	.range-pill--active {
		background-color: var(--color-primary);
		color: var(--color-primary-ink);

		&:hover {
			color: var(--color-primary-ink);
		}
	}

	.inline-code {
		font-family: ui-monospace, monospace;
		font-size: 0.8rem;
		padding: 0.1rem 0.35rem;
		border-radius: 4px;
		background-color: rgba(0, 0, 0, 0.28);
	}

	.kpi-grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.75rem;
	}

	@media (min-width: 640px) {
		.kpi-grid {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}

	.kpi-card {
		padding: 1rem 1.1rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.kpi-card__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.4rem;
		margin-bottom: 0.2rem;
	}

	.kpi-card__label {
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--text-muted);
	}

	.kpi-card__icon {
		color: var(--color-primary);
		display: inline-flex;
	}

	.kpi-card__icon--info {
		color: var(--color-info);
	}

	.kpi-card__icon--success {
		color: var(--color-success);
	}

	.kpi-card__value {
		font-family: var(--font-display);
		font-size: var(--text-xl);
		font-weight: 700;
		font-variant-numeric: tabular-nums;
		color: var(--text-primary);
	}

	.kpi-card__sub {
		font-size: 11px;
		color: var(--text-muted);
	}

	.detail-grid {
		display: grid;
		grid-template-columns: 1fr;
		gap: 1rem;
		align-items: start;
	}

	.detail-grid--stretch {
		align-items: stretch;
	}

	.detail-grid--stretch .panel__trigger {
		height: 100%;
	}

	@media (min-width: 768px) {
		.detail-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	.panel {
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}

	.panel__trigger {
		width: 100%;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.85rem;
		padding: 1.1rem 1.25rem;
		text-align: left;
		transition: background-color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
		}
	}

	.panel__trigger-text {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}

	.panel__title-row {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.panel__trigger h3 {
		font-size: var(--text-base);
		font-weight: 600;
		color: var(--text-primary);
	}

	.panel__count {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-width: 20px;
		height: 20px;
		padding: 0 0.4rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		font-size: 11px;
		font-weight: 600;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}

	.panel__trigger p {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.panel__chevron {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 28px;
		height: 28px;
		border-radius: var(--radius-pill);
		color: var(--text-muted);
		flex-shrink: 0;
		transition:
			transform var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);
	}

	.panel__chevron--open {
		transform: rotate(180deg);
		color: var(--text-secondary);
	}

	.panel__body {
		padding: 0.25rem 1.25rem 1.25rem;
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}

	.panel-empty {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		text-align: center;
		gap: 0.3rem;
		padding: 1.5rem 0.75rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-input);
		border: 1px dashed var(--border-subtle);
	}

	.panel-empty__icon {
		width: 36px;
		height: 36px;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		color: var(--text-muted);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		margin-bottom: 0.2rem;
	}

	.panel-empty__title {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-secondary);
	}

	.panel-empty__sub {
		font-size: var(--text-xs);
		color: var(--text-muted);
		max-width: 30ch;
		line-height: 1.45;
	}

	.panel__footer {
		padding-top: 0.5rem;
		border-top: 1px solid var(--border-subtle);
		display: flex;
		justify-content: flex-start;
	}

	.panel__toggle {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--color-primary);
		padding: 0.25rem 0;

		&:hover {
			text-decoration: underline;
		}
	}

	.ranked-list {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.7rem;
	}

	.art-row {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.35rem 0.4rem;
		margin: -0.35rem -0.4rem;
		border-radius: var(--radius-sm);
		transition: background-color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
		}
	}

	.art-rank {
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
		min-width: 24px;
		flex-shrink: 0;
	}

	.art-thumb {
		width: 40px;
		height: 40px;
		border-radius: var(--radius-xs);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		overflow: hidden;
		flex-shrink: 0;
		display: flex;
		align-items: center;
		justify-content: center;
		color: var(--text-muted);
	}

	.art-thumb img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		display: block;
	}

	.art-info {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.art-info__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.6rem;
		font-size: var(--text-sm);
	}

	.art-title {
		color: var(--text-primary);
		font-weight: 500;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.art-title--untitled {
		font-style: italic;
		color: var(--text-muted);
	}

	.art-metrics {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		flex-shrink: 0;
		font-variant-numeric: tabular-nums;
	}

	.art-views {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		font-variant-numeric: tabular-nums;
	}

	.art-zoom {
		display: inline-flex;
		align-items: center;
		gap: 0.2rem;
		padding: 0.1rem 0.4rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		font-size: 11px;
		color: var(--text-secondary);
	}

	.bar-track {
		width: 100%;
		height: 6px;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		overflow: hidden;
	}

	.bar-track--slim {
		height: 5px;
	}

	.bar-track--stacked {
		display: flex;
		gap: 2px;
	}

	.bar-fill {
		height: 100%;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary);
		transition: width var(--duration-base) var(--ease-out);
	}

	.bar-fill--info {
		background-color: var(--color-info);
	}

	.bar-fill--success {
		background-color: var(--color-success);
	}

	.snapshot-blocks {
		display: flex;
		flex-direction: column;
		gap: 1.05rem;
	}

	.split-block {
		display: flex;
		flex-direction: column;
		gap: 0.45rem;
	}

	.split-block__head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: var(--text-xs);
	}

	.split-block__title {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
		font-weight: 600;
		color: var(--text-primary);
	}

	.split-block__meta {
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}

	.dual-bar {
		width: 100%;
		height: 8px;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		overflow: hidden;
		display: flex;
		gap: 2px;
	}

	.dual-bar__a {
		height: 100%;
		background-color: var(--color-primary);
	}

	.dual-bar__b {
		height: 100%;
		background-color: var(--color-info);
	}

	.dual-bar__c {
		height: 100%;
		background-color: var(--color-success);
	}

	.split-block__legend {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: 11px;
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
	}

	.split-block__legend span {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}

	.swatch {
		width: 7px;
		height: 7px;
		border-radius: var(--radius-pill);
		display: inline-block;
	}

	.swatch--a {
		background-color: var(--color-primary);
	}

	.swatch--b {
		background-color: var(--color-info);
	}

	.swatch--c {
		background-color: var(--color-success);
	}

	.mini-legend {
		display: flex;
		align-items: center;
		gap: 0.85rem;
		font-size: 11px;
		color: var(--text-muted);
	}

	.mini-legend span {
		display: inline-flex;
		align-items: center;
		gap: 0.3rem;
	}

	.ref-list {
		list-style: none;
		display: flex;
		flex-direction: column;
		gap: 0.55rem;
		margin-top: 0.15rem;
	}

	.ref-row {
		display: flex;
		flex-direction: column;
		gap: 0.25rem;
	}

	.ref-row__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: var(--text-xs);
	}

	.ref-name {
		color: var(--text-secondary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ref-name--icon {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}

	.ref-val {
		display: inline-flex;
		align-items: baseline;
		gap: 0.35rem;
		font-variant-numeric: tabular-nums;
		color: var(--text-muted);
		flex-shrink: 0;
	}

	.ref-val strong {
		color: var(--text-primary);
		font-weight: 600;
	}

	.cat-row {
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.cat-row__top {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
		font-size: var(--text-sm);
	}

	.cat-name {
		color: var(--text-primary);
		font-weight: 500;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.cat-meta {
		font-size: var(--text-xs);
		color: var(--text-muted);
		font-variant-numeric: tabular-nums;
		flex-shrink: 0;
	}

	.modal-search {
		display: flex;
		align-items: center;
		gap: 0.5rem;
		padding: 0 0.85rem;
		height: 42px;
		border-radius: var(--radius-sm);
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		color: var(--text-muted);

		&:focus-within {
			border-color: var(--color-primary);
			color: var(--text-primary);
		}
	}

	.modal-search input {
		flex: 1;
		min-width: 0;
		background: transparent;
		border: none;
		outline: none;
		color: var(--text-primary);
		font-size: var(--text-sm);
	}

	.modal-empty {
		font-size: var(--text-sm);
		color: var(--text-muted);
		text-align: center;
		padding: 1.5rem 0;
	}
</style>
