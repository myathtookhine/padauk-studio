<script lang="ts">
	export interface DailyTrafficPoint {
		day: string;
		page_views: number;
		visitors: number;
		new_visitors: number;
		gallery_views: number;
		artwork_views: number;
		lab_views: number;
		about_views: number;
	}

	interface Props {
		points: DailyTrafficPoint[];
	}

	let { points }: Props = $props();

	const W = 720;
	const H = 220;
	const PAD = { top: 18, right: 16, bottom: 30, left: 40 };
	const PLOT_W = W - PAD.left - PAD.right;
	const PLOT_H = H - PAD.top - PAD.bottom;

	let hoveredIndex = $state<number | null>(null);
	let svgEl = $state<SVGSVGElement | null>(null);

	function niceMax(value: number): number {
		if (value <= 4) return 4;
		if (value <= 10) return Math.ceil(value / 2) * 2;
		const exp = Math.pow(10, Math.floor(Math.log10(value)));
		const norm = value / exp;
		if (norm <= 1.5) return 1.5 * exp;
		if (norm <= 2) return 2 * exp;
		if (norm <= 3) return 3 * exp;
		if (norm <= 5) return 5 * exp;
		if (norm <= 8) return 8 * exp;
		return 10 * exp;
	}

	function formatShortDate(isoDay: string): string {
		const parts = isoDay.split('-').map(Number);
		if (parts.length !== 3) return isoDay;
		const d = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
		return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
	}

	interface XY {
		x: number;
		y: number;
	}

	/** Monotone cubic spline (Fritsch-Carlson) so curves never overshoot below 0. */
	function buildSmoothPath(coords: XY[]): string {
		if (coords.length === 0) return '';
		if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
		if (coords.length === 2) {
			return `M ${coords[0].x} ${coords[0].y} L ${coords[1].x} ${coords[1].y}`;
		}

		const n = coords.length;
		const dx: number[] = [];
		const dy: number[] = [];
		const slope: number[] = [];

		for (let i = 0; i < n - 1; i++) {
			const dxi = coords[i + 1].x - coords[i].x;
			const dyi = coords[i + 1].y - coords[i].y;
			dx.push(dxi);
			dy.push(dyi);
			slope.push(dxi === 0 ? 0 : dyi / dxi);
		}

		const tangents: number[] = new Array(n).fill(0);
		tangents[0] = slope[0];
		tangents[n - 1] = slope[n - 2];

		for (let i = 1; i < n - 1; i++) {
			if (slope[i - 1] * slope[i] <= 0) {
				tangents[i] = 0;
			} else {
				const w1 = 2 * dx[i] + dx[i - 1];
				const w2 = dx[i] + 2 * dx[i - 1];
				tangents[i] = (w1 + w2) / (w1 / slope[i - 1] + w2 / slope[i]);
			}
		}

		let d = `M ${coords[0].x.toFixed(2)} ${coords[0].y.toFixed(2)}`;
		for (let i = 0; i < n - 1; i++) {
			const step = dx[i] / 3;
			const c1x = coords[i].x + step;
			const c1y = coords[i].y + tangents[i] * step;
			const c2x = coords[i + 1].x - step;
			const c2y = coords[i + 1].y - tangents[i + 1] * step;
			d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${coords[i + 1].x.toFixed(2)} ${coords[i + 1].y.toFixed(2)}`;
		}
		return d;
	}

	const hasAnyTraffic = $derived(points.some((p) => p.page_views > 0 || p.visitors > 0));

	const yMax = $derived.by(() => {
		let maxVal = 0;
		for (const p of points) {
			if (p.page_views > maxVal) maxVal = p.page_views;
			if (p.visitors > maxVal) maxVal = p.visitors;
		}
		return niceMax(maxVal);
	});

	const yTicks = $derived([
		{ value: yMax, y: PAD.top },
		{ value: Math.round(yMax / 2), y: PAD.top + PLOT_H / 2 },
		{ value: 0, y: PAD.top + PLOT_H }
	]);

	function xForIndex(idx: number): number {
		if (points.length <= 1) return PAD.left + PLOT_W / 2;
		return PAD.left + (idx / (points.length - 1)) * PLOT_W;
	}

	function yForValue(val: number): number {
		if (yMax <= 0) return PAD.top + PLOT_H;
		return PAD.top + PLOT_H - (val / yMax) * PLOT_H;
	}

	const viewsCoords = $derived(
		points.map((p, idx) => ({
			x: xForIndex(idx),
			y: yForValue(p.page_views)
		}))
	);

	const sessionsCoords = $derived(
		points.map((p, idx) => ({
			x: xForIndex(idx),
			y: yForValue(p.visitors)
		}))
	);

	const viewsLinePath = $derived(buildSmoothPath(viewsCoords));
	const sessionsLinePath = $derived(buildSmoothPath(sessionsCoords));

	const viewsAreaPath = $derived.by(() => {
		if (viewsCoords.length === 0) return '';
		const baseY = PAD.top + PLOT_H;
		const first = viewsCoords[0];
		const last = viewsCoords[viewsCoords.length - 1];
		return `${viewsLinePath} L ${last.x.toFixed(2)} ${baseY} L ${first.x.toFixed(2)} ${baseY} Z`;
	});

	const xTicks = $derived.by(() => {
		if (points.length === 0) return [];
		if (points.length <= 7) {
			return points.map((p, idx) => ({
				idx,
				x: xForIndex(idx),
				label: formatShortDate(p.day)
			}));
		}
		const targetCount = 6;
		const result: Array<{ idx: number; x: number; label: string }> = [];
		const used = new Set<number>();
		for (let i = 0; i < targetCount; i++) {
			const idx = Math.round((i / (targetCount - 1)) * (points.length - 1));
			if (!used.has(idx)) {
				used.add(idx);
				result.push({
					idx,
					x: xForIndex(idx),
					label: formatShortDate(points[idx].day)
				});
			}
		}
		return result;
	});

	const pageTotals = $derived.by(() => {
		let gallery = 0;
		let artwork = 0;
		let lab = 0;
		let about = 0;
		for (const p of points) {
			gallery += p.gallery_views;
			artwork += p.artwork_views;
			lab += p.lab_views;
			about += p.about_views;
		}
		const total = gallery + artwork + lab + about;
		const pct = (n: number) => (total > 0 ? Math.round((n / total) * 100) : 0);
		return {
			total,
			items: [
				{ id: 'gallery', label: 'Gallery', count: gallery, pct: pct(gallery), color: 'var(--color-primary)' },
				{ id: 'artwork', label: 'Artwork Details', count: artwork, pct: pct(artwork), color: 'var(--color-info)' },
				{ id: 'lab', label: 'Lab', count: lab, pct: pct(lab), color: 'var(--color-success)' },
				{ id: 'about', label: 'About', count: about, pct: pct(about), color: 'var(--text-secondary)' }
			]
		};
	});

	const activePoint = $derived(
		hoveredIndex !== null && points[hoveredIndex] ? points[hoveredIndex] : null
	);

	const activeX = $derived(hoveredIndex !== null ? xForIndex(hoveredIndex) : 0);
	const activeLeftPct = $derived(Math.min(82, Math.max(18, (activeX / W) * 100)));

	function handlePointerMove(e: PointerEvent) {
		if (!svgEl || points.length === 0) return;
		const rect = svgEl.getBoundingClientRect();
		if (rect.width <= 0) return;
		const svgX = ((e.clientX - rect.left) / rect.width) * W;
		const ratio = Math.max(0, Math.min(1, (svgX - PAD.left) / PLOT_W));
		hoveredIndex = points.length === 1 ? 0 : Math.round(ratio * (points.length - 1));
	}

	function handlePointerLeave() {
		hoveredIndex = null;
	}
</script>

<div class="traffic-card">
	<div class="traffic-card__head">
		<div>
			<h3>Visitors &amp; Page Views</h3>
			<p>Daily unique visitors (one per browser per day) and total page views across public pages.</p>
		</div>
		<div class="legend" aria-label="Chart legend">
			<span class="legend__item">
				<span class="legend__dot legend__dot--views"></span>
				<span>Page Views</span>
			</span>
			<span class="legend__item">
				<span class="legend__dot legend__dot--visitors"></span>
				<span>Visitors</span>
			</span>
		</div>
	</div>

	<div class="chart-stage">
		<svg
			bind:this={svgEl}
			viewBox="0 0 {W} {H}"
			class="chart-svg"
			role="img"
			aria-label="Daily visitors and page views chart"
			onpointermove={handlePointerMove}
			onpointerdown={handlePointerMove}
			onpointerleave={handlePointerLeave}
		>
			<defs>
				<linearGradient id="padaukViewsFill" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0%" stop-color="#fab304" stop-opacity="0.28" />
					<stop offset="100%" stop-color="#fab304" stop-opacity="0.0" />
				</linearGradient>
			</defs>

			<!-- Y gridlines & labels -->
			{#each yTicks as tick (tick.y)}
				<line
					x1={PAD.left}
					x2={W - PAD.right}
					y1={tick.y}
					y2={tick.y}
					class="grid-line"
				/>
				<text x={PAD.left - 8} y={tick.y + 4} text-anchor="end" class="axis-label">
					{tick.value}
				</text>
			{/each}

			<!-- X date ticks -->
			{#each xTicks as tick (tick.idx)}
				<text x={tick.x} y={H - 8} text-anchor="middle" class="axis-label">
					{tick.label}
				</text>
			{/each}

			{#if points.length > 1}
				<path d={viewsAreaPath} fill="url(#padaukViewsFill)" />
				<path d={viewsLinePath} fill="none" class="line-views" />
				<path d={sessionsLinePath} fill="none" class="line-visitors" />
			{:else if points.length === 1}
				<circle cx={viewsCoords[0].x} cy={viewsCoords[0].y} r="4.5" class="dot-views" />
				<circle cx={sessionsCoords[0].x} cy={sessionsCoords[0].y} r="4" class="dot-visitors" />
			{/if}

			{#if hoveredIndex !== null && activePoint}
				<line
					x1={activeX}
					x2={activeX}
					y1={PAD.top}
					y2={PAD.top + PLOT_H}
					class="crosshair"
				/>
				<circle
					cx={viewsCoords[hoveredIndex].x}
					cy={viewsCoords[hoveredIndex].y}
					r="4.5"
					class="dot-views"
				/>
				<circle
					cx={sessionsCoords[hoveredIndex].x}
					cy={sessionsCoords[hoveredIndex].y}
					r="4"
					class="dot-visitors"
				/>
			{/if}
		</svg>

		{#if activePoint}
			<div class="tooltip" style:left="{activeLeftPct}%">
				<div class="tooltip__date">{formatShortDate(activePoint.day)}</div>
				<div class="tooltip__rows">
					<div class="tooltip__row">
						<span class="tooltip__label">
							<span class="legend__dot legend__dot--views"></span>
							Views
						</span>
						<strong>{activePoint.page_views}</strong>
					</div>
					<div class="tooltip__row">
						<span class="tooltip__label">
							<span class="legend__dot legend__dot--visitors"></span>
							Visitors
						</span>
						<strong>{activePoint.visitors}</strong>
					</div>
					{#if activePoint.visitors > 0}
						<div class="tooltip__row tooltip__row--sub">
							<span class="tooltip__label">New · Returning</span>
							<strong>{activePoint.new_visitors} · {activePoint.visitors - activePoint.new_visitors}</strong>
						</div>
					{/if}
				</div>
				{#if activePoint.page_views > 0}
					<div class="tooltip__pages">
						Gallery {activePoint.gallery_views} · Art {activePoint.artwork_views} · Lab {activePoint.lab_views} · About {activePoint.about_views}
					</div>
				{/if}
			</div>
		{:else if !hasAnyTraffic}
			<div class="chart-empty-hint">
				No production visits recorded in this period yet.
			</div>
		{/if}
	</div>

	<div class="breakdown">
		<div class="breakdown__bar" aria-hidden="true">
			{#if pageTotals.total > 0}
				{#each pageTotals.items as item (item.id)}
					{#if item.count > 0}
						<div
							class="breakdown__seg"
							style:width="{(item.count / pageTotals.total) * 100}%"
							style:background-color={item.color}
						></div>
					{/if}
				{/each}
			{/if}
		</div>

		<div class="breakdown__grid">
			{#each pageTotals.items as item (item.id)}
				<div class="breakdown__item">
					<span class="breakdown__name">
						<span class="breakdown__dot" style:background-color={item.color}></span>
						<span>{item.label}</span>
					</span>
					<span class="breakdown__val">
						<strong>{item.count.toLocaleString()}</strong>
						<span class="breakdown__pct">{item.pct}%</span>
					</span>
				</div>
			{/each}
		</div>
	</div>
</div>

<style>
	.traffic-card {
		padding: 1.25rem;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
		display: flex;
		flex-direction: column;
		gap: 1.1rem;
	}

	.traffic-card__head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-start;
		justify-content: space-between;
		gap: 0.75rem;
	}

	.traffic-card__head h3 {
		font-size: var(--text-base);
		font-weight: 600;
		margin-bottom: 0.15rem;
	}

	.traffic-card__head p {
		font-size: var(--text-xs);
		color: var(--text-muted);
	}

	.legend {
		display: flex;
		align-items: center;
		gap: 0.9rem;
		font-size: var(--text-xs);
		color: var(--text-secondary);
	}

	.legend__item {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}

	.legend__dot {
		width: 8px;
		height: 8px;
		border-radius: var(--radius-pill);
		display: inline-block;
		flex-shrink: 0;
	}

	.legend__dot--views {
		background-color: var(--color-primary);
	}

	.legend__dot--visitors {
		background-color: var(--color-info);
	}

	.chart-stage {
		position: relative;
		width: 100%;
		touch-action: pan-y;
	}

	.chart-svg {
		display: block;
		width: 100%;
		height: auto;
		min-height: 170px;
		max-height: 240px;
		overflow: visible;
		cursor: crosshair;
	}

	.grid-line {
		stroke: var(--border-subtle);
		stroke-dasharray: 3 4;
		stroke-width: 1;
	}

	.axis-label {
		fill: var(--text-muted);
		font-size: 11px;
		font-family: var(--font-body);
		font-variant-numeric: tabular-nums;
		user-select: none;
	}

	.line-views {
		stroke: var(--color-primary);
		stroke-width: 2.25;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.line-visitors {
		stroke: var(--color-info);
		stroke-width: 1.85;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.crosshair {
		stroke: var(--border-strong);
		stroke-width: 1;
		stroke-dasharray: 3 3;
	}

	.dot-views {
		fill: var(--color-primary);
		stroke: var(--bg-surface);
		stroke-width: 2;
	}

	.dot-visitors {
		fill: var(--color-info);
		stroke: var(--bg-surface);
		stroke-width: 2;
	}

	.tooltip {
		position: absolute;
		top: 6px;
		transform: translateX(-50%);
		pointer-events: none;
		z-index: 5;
		min-width: 160px;
		padding: 0.55rem 0.7rem;
		border-radius: var(--radius-sm);
		background-color: rgba(20, 20, 20, 0.94);
		border: 1px solid var(--border-default);
		box-shadow: var(--shadow-toast);
		font-size: var(--text-xs);
		display: flex;
		flex-direction: column;
		gap: 0.35rem;
	}

	.tooltip__date {
		font-weight: 600;
		color: var(--text-primary);
	}

	.tooltip__rows {
		display: flex;
		flex-direction: column;
		gap: 0.2rem;
	}

	.tooltip__row {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 1rem;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}

	.tooltip__label {
		display: inline-flex;
		align-items: center;
		gap: 0.35rem;
	}

	.tooltip__row--sub {
		font-size: 0.92em;
		opacity: 0.8;
		padding-left: 1rem;
	}

	.tooltip__row strong {
		color: var(--text-primary);
		font-weight: 600;
	}

	.tooltip__pages {
		padding-top: 0.3rem;
		border-top: 1px solid var(--border-subtle);
		color: var(--text-muted);
		font-size: 11px;
		white-space: nowrap;
	}

	.chart-empty-hint {
		position: absolute;
		inset: 0 0 26px 32px;
		display: flex;
		align-items: center;
		justify-content: center;
		pointer-events: none;
		font-size: var(--text-xs);
		color: var(--text-muted);
		text-align: center;
		padding: 0 1rem;
	}

	.breakdown {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding-top: 0.85rem;
		border-top: 1px solid var(--border-subtle);
	}

	.breakdown__bar {
		width: 100%;
		height: 6px;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		overflow: hidden;
		display: flex;
		gap: 2px;
	}

	.breakdown__seg {
		height: 100%;
		min-width: 4px;
		transition: width var(--duration-base) var(--ease-out);
	}

	.breakdown__grid {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 0.5rem 1rem;
	}

	@media (min-width: 640px) {
		.breakdown__grid {
			grid-template-columns: repeat(4, minmax(0, 1fr));
		}
	}

	.breakdown__item {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.45rem;
		padding: 0.45rem 0.65rem;
		border-radius: var(--radius-xs);
		background-color: var(--bg-input);
		border: 1px solid var(--border-subtle);
		font-size: var(--text-xs);
	}

	.breakdown__name {
		display: inline-flex;
		align-items: center;
		gap: 0.4rem;
		color: var(--text-secondary);
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.breakdown__dot {
		width: 7px;
		height: 7px;
		border-radius: var(--radius-pill);
		flex-shrink: 0;
	}

	.breakdown__val {
		display: inline-flex;
		align-items: baseline;
		gap: 0.3rem;
		font-variant-numeric: tabular-nums;
		flex-shrink: 0;
	}

	.breakdown__val strong {
		color: var(--text-primary);
		font-weight: 600;
	}

	.breakdown__pct {
		color: var(--text-muted);
		font-size: 11px;
	}
</style>
