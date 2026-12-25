<script module lang="ts">
	type SlideDirection = 'prev' | 'next' | 'none';
	let pendingArtworkDirection: SlideDirection = 'none';
	let hasShownPinchGuide = false;
</script>

<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { browser } from '$app/environment';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import ArrowLeft from 'phosphor-svelte/lib/ArrowLeft';
	import ArrowRight from 'phosphor-svelte/lib/ArrowRight';
	import ArrowUpRight from 'phosphor-svelte/lib/ArrowUpRight';
	import ArrowsOutSimple from 'phosphor-svelte/lib/ArrowsOutSimple';
	import CaretLeft from 'phosphor-svelte/lib/CaretLeft';
	import CaretRight from 'phosphor-svelte/lib/CaretRight';
	import ChatCircleDots from 'phosphor-svelte/lib/ChatCircleDots';
	import Check from 'phosphor-svelte/lib/Check';
	import Copy from 'phosphor-svelte/lib/Copy';
	import EnvelopeSimple from 'phosphor-svelte/lib/EnvelopeSimple';
	import Images from 'phosphor-svelte/lib/Images';
	import Minus from 'phosphor-svelte/lib/Minus';
	import Plus from 'phosphor-svelte/lib/Plus';
	import ShareNetwork from 'phosphor-svelte/lib/ShareNetwork';
	import Translate from 'phosphor-svelte/lib/Translate';
	import X from 'phosphor-svelte/lib/X';
	import Button from '$components/ui/Button.svelte';
	import EmptyState from '$components/ui/EmptyState.svelte';
	import Modal from '$components/ui/Modal.svelte';
	import SocialIcon from '$components/SocialIcon.svelte';
	import ArtworkShareModal from '$components/ArtworkShareModal.svelte';
	import { getSocialIcon } from '$lib/config/social-icons';
	import { getSupabase } from '$lib/supabase';
	import { network } from '$lib/stores/network.svelte';
	import { galleryView } from '$lib/stores/galleryView.svelte';
	import { artworkTransition } from '$lib/stores/artworkTransition.svelte';
	import { toast } from '$lib/stores/toast.svelte';
	import { i18n } from '$lib/i18n/index.svelte';
	import { studioConfig } from '$lib/config/studio.config';
	import { isUntitledArtwork, getArtworkCategoryIds } from '$lib/utils/artwork';
	import { trackArtworkView, trackArtworkLightbox } from '$lib/utils/analytics';
	import type { Artwork, Category, StudioSettings } from '$types/studio';

	type CategorySummary = Pick<Category, 'id' | 'slug' | 'name_en' | 'name_my'>;
	type ArtworkWithCategory = Artwork & {
		category?: CategorySummary | null;
	};

	type NeighbourArtwork = Pick<Artwork, 'slug' | 'title_en' | 'title_my'>;

	const MIN_ZOOM = 1;
	const MAX_ZOOM = 4;
	const ZOOM_STEP = 0.5;

	const slug = $derived(page.params.slug);
	const initialTransition =
		artworkTransition.active?.direction === 'to-detail' &&
		artworkTransition.active.slug === page.params.slug
			? artworkTransition.active
			: null;

	let artwork = $state<ArtworkWithCategory | null>(initialTransition?.artworkSnapshot ?? null);
	let allCategories = $state<CategorySummary[]>(initialTransition?.categoriesSnapshot ?? []);
	let studioSettings = $state<StudioSettings | null>(null);
	let prevArtwork = $state<NeighbourArtwork | null>(null);
	let nextArtwork = $state<NeighbourArtwork | null>(null);
	let activeIndex = $state(0);
	let loading = $state(!initialTransition?.artworkSnapshot);
	let switchingArtwork = $state(false);
	let artworkDirection = $state<SlideDirection>('none');
	let imageDirection = $state<SlideDirection>('none');
	let shareModalOpen = $state(false);
	let inquireModalOpen = $state(false);
	let refCopied = $state(false);

	let dialogEl = $state<HTMLDialogElement | null>(null);
	let viewportEl = $state<HTMLDivElement | null>(null);
	let imageBtnEl = $state<HTMLButtonElement | null>(null);
	let detailImgEl = $state<HTMLImageElement | null>(null);

	let zoom = $state(1);
	let panX = $state(0);
	let panY = $state(0);
	let dragging = $state(false);
	let dragStartX = 0;
	let dragStartY = 0;
	let dragOriginX = 0;
	let dragOriginY = 0;
	let swipeStartX = 0;
	let swipeStartY = 0;
	let swiping = false;
	let loadRequestId = 0;

	$effect(() => {
		const currentSlug = slug;
		void network.reconnectCount;
		untrack(() => {
			loadArtwork(currentSlug);
			loadStudioSettings();
		});
	});

	async function loadStudioSettings() {
		if (studioSettings) return;
		const supabase = getSupabase();
		if (!supabase) return;
		const { data } = await supabase
			.from('studio_settings')
			.select('*')
			.eq('id', 'default')
			.maybeSingle();
		if (data) {
			studioSettings = data as StudioSettings;
		}
	}

	// Land the incoming 3D Hall flyer right onto the detail artwork image box
	$effect(() => {
		const transition = artworkTransition.active;
		const imgEl = detailImgEl;
		const currentArt = artwork;
		if (
			!transition ||
			transition.direction !== 'to-detail' ||
			(transition.phase !== 'waiting-target' && transition.phase !== 'covering') ||
			!imgEl ||
			!currentArt ||
			currentArt.slug !== transition.slug
		) {
			return;
		}

		let cancelled = false;
		const triggerLanding = () => {
			if (cancelled || !imgEl) return;
			const rect = imgEl.getBoundingClientRect();
			if (rect.width > 10 && rect.height > 10) {
				artworkTransition.landAt({
					left: rect.left,
					top: rect.top,
					width: rect.width,
					height: rect.height
				});
			} else {
				artworkTransition.completeFlight();
			}
		};

		tick().then(() => {
			if (cancelled) return;
			requestAnimationFrame(() => {
				if (cancelled) return;
				const rect = imgEl.getBoundingClientRect();
				if (rect.width > 10 && rect.height > 10) {
					triggerLanding();
				} else if (imgEl.complete) {
					triggerLanding();
				} else {
					imgEl.addEventListener('load', triggerLanding, { once: true });
					imgEl.addEventListener('error', () => artworkTransition.completeFlight(), { once: true });
				}
			});
		});

		return () => {
			cancelled = true;
		};
	});

	// Preload adjacent artworks' cover images so Previous/Next slides are instant and smooth
	$effect(() => {
		if (!browser || !galleryView.hasCache) return;
		const slugs = [prevArtwork?.slug, nextArtwork?.slug].filter(Boolean) as string[];
		for (const s of slugs) {
			const match = galleryView.cachedArtworks.find((a) => a.slug === s);
			const url = match?.images?.[0]?.url;
			if (url) {
				const img = new Image();
				img.src = url;
			}
		}
	});

	async function loadArtwork(currentSlug: string | undefined) {
		const reqId = ++loadRequestId;
		if (!currentSlug) {
			loading = false;
			switchingArtwork = false;
			return;
		}

		// Instant memory transition when artwork is already in gallery cache
		const cachedList = galleryView.cachedArtworks;
		const cachedIdx = cachedList.findIndex((item) => item.slug === currentSlug);
		if (cachedIdx >= 0) {
			const cachedArt = cachedList[cachedIdx];
			artworkDirection = pendingArtworkDirection;
			pendingArtworkDirection = 'none';
			imageDirection = 'none';
			activeIndex = 0;
			resetZoom();

			artwork = cachedArt;
			if (galleryView.cachedCategories.length > 0) {
				allCategories = galleryView.cachedCategories;
			}
			prevArtwork = cachedIdx > 0 ? cachedList[cachedIdx - 1] : null;
			nextArtwork = cachedIdx < cachedList.length - 1 ? cachedList[cachedIdx + 1] : null;
			loading = false;
			switchingArtwork = false;

			if (cachedArt.status === 'published') {
				trackArtworkView(cachedArt.id);
			}
			return;
		}

		const supabase = getSupabase();
		if (!supabase) {
			loading = false;
			switchingArtwork = false;
			return;
		}

		const hasPreloadedSnapshot =
			artwork !== null && artwork.slug === currentSlug;
		const isSwitching = artwork !== null && !hasPreloadedSnapshot;
		if (isSwitching) {
			switchingArtwork = true;
		} else if (!hasPreloadedSnapshot) {
			loading = true;
		}

		try {
			const [artRes, listRes, catRes] = await Promise.all([
				supabase
					.from('artworks')
					.select('*, category:categories(id, slug, name_en, name_my)')
					.eq('slug', currentSlug)
					.maybeSingle(),
				supabase
					.from('artworks')
					.select('*')
					.eq('status', 'published')
					.order('sort_order', { ascending: true })
					.order('created_at', { ascending: false }),
				supabase.from('categories').select('*').order('sort_order', { ascending: true })
			]);

			if (reqId !== loadRequestId) return;

			const fullList = (listRes.data as Artwork[]) ?? [];
			const fullCats = (catRes.data as Category[]) ?? [];
			if (fullList.length > 0 && !galleryView.hasCache) {
				galleryView.setCache(fullList, fullCats);
			}

			artworkDirection = pendingArtworkDirection;
			pendingArtworkDirection = 'none';
			imageDirection = 'none';
			activeIndex = 0;
			prevArtwork = null;
			nextArtwork = null;
			resetZoom();

			artwork = (artRes.data as ArtworkWithCategory) ?? null;
			allCategories = fullCats;

			if (artwork && artwork.status === 'published') {
				trackArtworkView(artwork.id);
			}

			if (fullList.length > 0) {
				const idx = fullList.findIndex((item) => item.slug === currentSlug);
				if (idx >= 0) {
					prevArtwork = idx > 0 ? fullList[idx - 1] : null;
					nextArtwork = idx < fullList.length - 1 ? fullList[idx + 1] : null;
				}
			}
		} finally {
			if (reqId === loadRequestId) {
				loading = false;
				switchingArtwork = false;
			}
		}
	}

	function handleWindowKeydown(e: KeyboardEvent) {
		if (dialogEl?.open || shareModalOpen || inquireModalOpen) return;
		const target = e.target as HTMLElement | null;
		if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
			return;
		}
		if (e.key === 'ArrowLeft' && prevArtwork) {
			pendingArtworkDirection = 'prev';
			goto(`/artworks/${prevArtwork.slug}`);
		} else if (e.key === 'ArrowRight' && nextArtwork) {
			pendingArtworkDirection = 'next';
			goto(`/artworks/${nextArtwork.slug}`);
		}
	}

	function clampPan(nextX: number, nextY: number, scale: number) {
		if (scale <= 1) return { x: 0, y: 0 };
		const rect = viewportEl?.getBoundingClientRect();
		const maxX = rect ? (rect.width * (scale - 1)) / 2 : 300 * (scale - 1);
		const maxY = rect ? (rect.height * (scale - 1)) / 2 : 300 * (scale - 1);
		return {
			x: Math.max(-maxX, Math.min(maxX, nextX)),
			y: Math.max(-maxY, Math.min(maxY, nextY))
		};
	}

	function setZoom(next: number) {
		const clamped = Math.round(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, next)) * 100) / 100;
		if (clamped <= 1) {
			zoom = 1;
			panX = 0;
			panY = 0;
			dragging = false;
			return;
		}
		const ratio = clamped / zoom;
		const bounded = clampPan(panX * ratio, panY * ratio, clamped);
		zoom = clamped;
		panX = bounded.x;
		panY = bounded.y;
	}

	function zoomIn() {
		setZoom(zoom + ZOOM_STEP);
	}

	function zoomOut() {
		setZoom(zoom - ZOOM_STEP);
	}

	function resetZoom() {
		zoom = 1;
		panX = 0;
		panY = 0;
		dragging = false;
	}

	function toggleDoubleClickZoom() {
		if (zoom > 1) {
			resetZoom();
		} else {
			setZoom(2.5);
		}
	}

	let showPinchGuide = $state(false);
	let pinchGuideTimer: ReturnType<typeof setTimeout> | null = null;

	function dismissPinchGuide() {
		if (pinchGuideTimer) {
			clearTimeout(pinchGuideTimer);
			pinchGuideTimer = null;
		}
		showPinchGuide = false;
	}

	function openLightbox() {
		resetZoom();
		dialogEl?.showModal();
		if (
			browser &&
			!hasShownPinchGuide &&
			window.matchMedia('(pointer: coarse), (max-width: 767px)').matches
		) {
			hasShownPinchGuide = true;
			showPinchGuide = true;
			if (pinchGuideTimer) clearTimeout(pinchGuideTimer);
			pinchGuideTimer = setTimeout(() => {
				showPinchGuide = false;
				pinchGuideTimer = null;
			}, 3400);
		}
		if (artwork && artwork.status === 'published') {
			trackArtworkLightbox(artwork.id);
		}
	}

	function closeLightbox() {
		dismissPinchGuide();
		dialogEl?.close();
	}

	function handleDialogClose() {
		dismissPinchGuide();
		resetZoom();
		imageBtnEl?.focus();
	}

	function selectImage(idx: number) {
		if (!artwork || idx === activeIndex) return;
		imageDirection = idx > activeIndex ? 'next' : 'prev';
		activeIndex = idx;
		resetZoom();
	}

	function prevImage() {
		if (!artwork || artwork.images.length <= 1) return;
		imageDirection = 'prev';
		activeIndex = (activeIndex - 1 + artwork.images.length) % artwork.images.length;
		resetZoom();
	}

	function nextImage() {
		if (!artwork || artwork.images.length <= 1) return;
		imageDirection = 'next';
		activeIndex = (activeIndex + 1) % artwork.images.length;
		resetZoom();
	}

	function handleDialogKeydown(e: KeyboardEvent) {
		if (e.key === 'ArrowLeft') {
			e.preventDefault();
			prevImage();
		} else if (e.key === 'ArrowRight') {
			e.preventDefault();
			nextImage();
		} else if (e.key === '+' || e.key === '=') {
			e.preventDefault();
			zoomIn();
		} else if (e.key === '-' || e.key === '_') {
			e.preventDefault();
			zoomOut();
		} else if (e.key === '0') {
			e.preventDefault();
			resetZoom();
		}
	}

	function handleWheel(e: WheelEvent) {
		e.preventDefault();
		const delta = e.deltaY < 0 ? 0.25 : -0.25;
		setZoom(zoom + delta);
	}

	const activePointers = new Map<number, { x: number; y: number }>();
	let pinching = false;
	let pinchStartDist = 0;
	let pinchStartZoom = 1;

	function handlePointerDown(e: PointerEvent) {
		if (showPinchGuide) dismissPinchGuide();
		if (e.pointerType === 'mouse' && e.button !== 0) return;
		activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		try {
			(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
		} catch {
			// Ignore if capture unsupported
		}

		if (activePointers.size === 2) {
			// Start 2-finger pinch-to-zoom
			const pts = Array.from(activePointers.values());
			pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
			pinchStartZoom = zoom;
			pinching = true;
			dragging = false;
			swiping = false;
			return;
		}

		if (activePointers.size > 2) return;

		if (zoom <= 1) {
			if (artwork && artwork.images.length > 1 && e.pointerType !== 'mouse') {
				swiping = true;
				swipeStartX = e.clientX;
				swipeStartY = e.clientY;
			}
			return;
		}
		dragging = true;
		dragStartX = e.clientX;
		dragStartY = e.clientY;
		dragOriginX = panX;
		dragOriginY = panY;
	}

	function handlePointerMove(e: PointerEvent) {
		if (activePointers.has(e.pointerId)) {
			activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
		}

		if (pinching && activePointers.size >= 2) {
			const pts = Array.from(activePointers.values());
			const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
			if (pinchStartDist > 8) {
				setZoom(pinchStartZoom * (dist / pinchStartDist));
			}
			return;
		}

		if (!dragging) return;
		const nextX = dragOriginX + (e.clientX - dragStartX);
		const nextY = dragOriginY + (e.clientY - dragStartY);
		const bounded = clampPan(nextX, nextY, zoom);
		panX = bounded.x;
		panY = bounded.y;
	}

	function handlePointerEnd(e: PointerEvent) {
		activePointers.delete(e.pointerId);

		if (pinching) {
			if (activePointers.size < 2) {
				pinching = false;
				pinchStartDist = 0;
				// If one finger remains while zoomed in, seamlessly continue panning
				if (activePointers.size === 1 && zoom > 1) {
					const [remaining] = Array.from(activePointers.values());
					dragging = true;
					dragStartX = remaining.x;
					dragStartY = remaining.y;
					dragOriginX = panX;
					dragOriginY = panY;
				} else {
					dragging = false;
				}
			}
			return;
		}

		if (swiping) {
			swiping = false;
			const dx = e.clientX - swipeStartX;
			const dy = e.clientY - swipeStartY;
			if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.2) {
				if (dx < 0) {
					nextImage();
				} else {
					prevImage();
				}
			}
		}
		dragging = false;
	}

	const activeImage = $derived(artwork?.images[activeIndex] ?? null);
	const isUntitled = $derived(artwork ? isUntitledArtwork(artwork) : false);
	const displayTitle = $derived(
		artwork
			? isUntitled
				? i18n.t.gallery.untitled
				: i18n.pick(artwork.title_en, artwork.title_my)
			: ''
	);
	const displayCategories = $derived.by(() => {
		if (!artwork) return [];
		const ids = new Set(getArtworkCategoryIds(artwork));
		if (ids.size === 0) return [];
		const matched = allCategories
			.filter((c) => ids.has(c.id))
			.map((c) => i18n.pick(c.name_en, c.name_my))
			.filter(Boolean);
		if (matched.length > 0) return matched;
		return artwork.category ? [i18n.pick(artwork.category.name_en, artwork.category.name_my)] : [];
	});
	const displayMedium = $derived(artwork ? i18n.pick(artwork.medium_en, artwork.medium_my) : '');
	const displayArtist = $derived.by(() => {
		if (!artwork) return '';
		const override = i18n.pick(artwork.artist_name_en, artwork.artist_name_my);
		if (override) return override;
		if (!studioSettings) return '';
		return i18n.pick(studioSettings.artist_name_en, studioSettings.artist_name_my);
	});
	const displayPrice = $derived.by(() => {
		if (!artwork || !artwork.show_price || artwork.price_amount == null) return '';
		if (artwork.availability === 'sold') return '';
		const amount = Number(artwork.price_amount);
		if (Number.isNaN(amount)) return '';
		const currency = artwork.price_currency || studioSettings?.default_currency || 'MMK';
		if (currency === 'USD') {
			return `$${amount.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
		}
		return `${amount.toLocaleString('en-US', { maximumFractionDigits: 0 })} MMK`;
	});
	const availabilityLabel = $derived(
		artwork?.availability ? i18n.t.gallery.availability[artwork.availability] : ''
	);
	const displayStory = $derived(artwork ? i18n.pick(artwork.description_en, artwork.description_my) : '');
	const hasMeta = $derived(
		Boolean(
			(artwork?.availability && availabilityLabel) ||
				displayArtist ||
				displayMedium ||
				artwork?.dimensions ||
				artwork?.year ||
				artwork?.edition ||
				displayPrice
		)
	);
	const hasContactLinks = $derived(
		Boolean(studioSettings?.email || (studioSettings?.socials && studioSettings.socials.length > 0))
	);
	const inquireMailHref = $derived.by(() => {
		const email = studioSettings?.email?.trim();
		if (!email) return '';
		const subject = encodeURIComponent(`Artwork Inquiry: ${displayTitle}`);
		const body = encodeURIComponent(`Hello,\n\nI would like to inquire about "${displayTitle}".\n${shareUrl}\n`);
		return `mailto:${email}?subject=${subject}&body=${body}`;
	});
	const zoomPercent = $derived(`${Math.round(zoom * 100)}%`);

	async function copyArtworkReference() {
		if (!browser || !artwork) return;
		const text = `${displayTitle} — ${shareUrl}`;
		try {
			await navigator.clipboard.writeText(text);
			refCopied = true;
			toast.success(i18n.t.gallery.inquireRefCopied);
			setTimeout(() => {
				refCopied = false;
			}, 2000);
		} catch {
			toast.error(i18n.t.gallery.copyFailed);
		}
	}

	const shareUrl = $derived(
		artwork
			? `${browser ? window.location.origin : studioConfig.siteUrl}/artworks/${artwork.slug}`
			: ''
	);
	const shareTitle = $derived(
		displayTitle ? `${displayTitle} — ${studioConfig.name}` : studioConfig.name
	);
	const shareText = $derived(
		displayMedium ? `${displayTitle} (${displayMedium}) — ${studioConfig.name}` : shareTitle
	);
	const canNativeShare = $derived(browser && typeof navigator.share === 'function');
	const nextLocale = $derived(i18n.locale === 'en' ? 'my' : 'en');
	const nextLocaleLabel = $derived(i18n.locale === 'en' ? 'မြန်မာ' : 'English');

	async function triggerNativeShare(): Promise<boolean> {
		if (!canNativeShare || !shareUrl) return false;
		try {
			await navigator.share({
				title: shareTitle,
				text: shareText,
				url: shareUrl
			});
			return true;
		} catch (err) {
			if (err instanceof DOMException && err.name === 'AbortError') {
				return true;
			}
			return false;
		}
	}

	function handleBackToGallery(e: MouseEvent) {
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
		e.preventDefault();

		if (artwork) {
			galleryView.setLastArtworkId(artwork.id);
		}

		const reduced =
			browser && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

		if (!reduced && (galleryView.mode === 'hall' || galleryView.mode === 'studio') && artwork && activeImage && detailImgEl) {
			const rect = detailImgEl.getBoundingClientRect();
			if (rect.width > 10 && rect.height > 10) {
				artworkTransition.startToHall({
					artworkId: artwork.id,
					slug: artwork.slug,
					imageUrl: activeImage.url,
					alt: displayTitle,
					fromRect: {
						left: rect.left,
						top: rect.top,
						width: rect.width,
						height: rect.height
					}
				});
				setTimeout(() => {
					artworkTransition.markWaitingTarget();
					goto('/');
				}, 150);
				return;
			}
		}

		goto('/');
	}

	async function handleShare() {
		if (!artwork) return;
		const isMobileDevice =
			browser &&
			(window.matchMedia('(pointer: coarse)').matches ||
				/android|iphone|ipad|ipod/i.test(navigator.userAgent));

		if (isMobileDevice && canNativeShare) {
			const handled = await triggerNativeShare();
			if (handled) return;
		}

		shareModalOpen = true;
	}
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<svelte:head>
	<title>{displayTitle ? `${displayTitle} — ` : ''}{studioConfig.name}</title>
</svelte:head>

<div class="detail-page">
	<div class="detail-topbar">
		<a
			href="/"
			class="back-btn"
			aria-label="Back to gallery"
			onclick={handleBackToGallery}
		>
			<ArrowLeft size={18} weight="bold" />
		</a>

		<div class="detail-topbar__actions">
			{#if studioConfig.features.bilingual}
				<button
					type="button"
					class="mobile-lang-btn"
					aria-label="Switch language to {nextLocaleLabel}"
					onclick={() => i18n.toggle()}
				>
					<Translate size={15} weight="regular" />
					<span lang={nextLocale}>{nextLocaleLabel}</span>
				</button>
			{/if}

			{#if artwork}
				<Button variant="secondary" size="sm" ariaLabel={i18n.t.gallery.shareArtwork} onclick={handleShare}>
					<ShareNetwork size={16} weight="bold" />
					<span>{i18n.t.gallery.share}</span>
				</Button>
			{/if}
		</div>
	</div>

	{#if loading}
		<div class="detail-skeleton"></div>
	{:else if artwork}
		{#key artwork.id}
			<div
				class={[
					'detail-layout',
					artworkDirection === 'next' && 'slide-from-right',
					artworkDirection === 'prev' && 'slide-from-left',
					switchingArtwork && 'detail-layout--switching'
				]}
			>
				<div class="detail-media">
					{#if activeImage}
						<div class="detail-frame">
							<button
								type="button"
								class="image-trigger"
								bind:this={imageBtnEl}
								aria-label={i18n.t.gallery.viewFullscreen}
								onclick={openLightbox}
							>
								{#key activeImage.url}
									<img
										bind:this={detailImgEl}
										class={[
											imageDirection === 'next' && 'slide-from-right',
											imageDirection === 'prev' && 'slide-from-left',
											artworkTransition.hideDetailImage && 'detail-img--hidden'
										]}
										src={activeImage.url}
										width={activeImage.width || undefined}
										height={activeImage.height || undefined}
										alt={activeImage.alt || displayTitle}
									/>
								{/key}
								<span class="image-trigger__icon" aria-hidden="true">
									<ArrowsOutSimple size={16} weight="bold" />
								</span>
							</button>
						</div>
					{/if}

					{#if artwork.images.length > 1}
						<div class="thumb-strip">
							{#each artwork.images as img, idx (img.url)}
								<button
									type="button"
									class={['thumb-btn', idx === activeIndex && 'thumb-btn--active']}
									onclick={() => selectImage(idx)}
									aria-label="View image {idx + 1}"
								>
									<img src={img.url} alt="" />
								</button>
							{/each}
						</div>
					{/if}
				</div>

				<aside class={['detail-info', !artworkTransition.revealDetailMeta && 'detail-info--entering']}>
					<div class="detail-head">
						{#if displayCategories.length > 0}
							<div class="detail-categories">
								{#each displayCategories as catLabel (catLabel)}
									<span class="detail-category">{catLabel}</span>
								{/each}
							</div>
						{/if}
						<h1 class={[isUntitled && 'detail-title--untitled']} lang={isUntitled ? 'en' : undefined}>
							{displayTitle}
						</h1>
					</div>

					{#if hasMeta}
						<dl class="meta-list">
							{#if artwork.availability && availabilityLabel}
								<div>
									<dt>{i18n.t.gallery.status}</dt>
									<dd class={['meta-status', `meta-status--${artwork.availability}`]}>
										{availabilityLabel}
									</dd>
								</div>
							{/if}
							{#if displayArtist}
								<div>
									<dt>{i18n.t.gallery.artist}</dt>
									<dd>{displayArtist}</dd>
								</div>
							{/if}
							{#if displayMedium}
								<div>
									<dt>{i18n.t.gallery.medium}</dt>
									<dd>{displayMedium}</dd>
								</div>
							{/if}
							{#if artwork.dimensions}
								<div>
									<dt>{i18n.t.gallery.dimensions}</dt>
									<dd>{artwork.dimensions}</dd>
								</div>
							{/if}
							{#if artwork.year}
								<div>
									<dt>{i18n.t.gallery.year}</dt>
									<dd>{artwork.year}</dd>
								</div>
							{/if}
							{#if artwork.edition}
								<div>
									<dt>{i18n.t.gallery.edition}</dt>
									<dd>{artwork.edition}</dd>
								</div>
							{/if}
							{#if displayPrice}
								<div>
									<dt>{i18n.t.gallery.price}</dt>
									<dd class="meta-price">{displayPrice}</dd>
								</div>
							{/if}
						</dl>
					{/if}

					{#if artwork.availability === 'available'}
						<div class="detail-inquire">
							<Button variant="primary" size="md" fullWidth onclick={() => (inquireModalOpen = true)}>
								<ChatCircleDots size={17} weight="bold" />
								<span>{i18n.t.gallery.inquire}</span>
							</Button>
						</div>
					{/if}

					{#if displayStory}
						<section class="detail-story-wrap">
							<h2>{i18n.t.gallery.story}</h2>
							<p class="detail-story">{displayStory}</p>
						</section>
					{/if}

					{#if prevArtwork || nextArtwork}
						<nav class="neighbours" aria-label="Adjacent artworks">
							{#if prevArtwork}
								<a
									href="/artworks/{prevArtwork.slug}"
									class="neighbour neighbour--prev"
									onclick={() => (pendingArtworkDirection = 'prev')}
								>
									<ArrowLeft size={16} weight="bold" />
									<span class="neighbour__label">{i18n.t.gallery.previous}</span>
								</a>
							{/if}

							{#if nextArtwork}
								<a
									href="/artworks/{nextArtwork.slug}"
									class="neighbour neighbour--next"
									onclick={() => (pendingArtworkDirection = 'next')}
								>
									<span class="neighbour__label">{i18n.t.gallery.next}</span>
									<ArrowRight size={16} weight="bold" />
								</a>
							{/if}
						</nav>
					{/if}
				</aside>
			</div>
		{/key}

		<dialog
			class="lightbox"
			bind:this={dialogEl}
			onclose={handleDialogClose}
			onkeydown={handleDialogKeydown}
			aria-label={displayTitle}
		>
			<div class="lightbox__stage">
				<div class="lightbox__topbar">
					{#if artwork.images.length > 1}
						<span class="lightbox__counter" aria-live="polite">
							{activeIndex + 1} / {artwork.images.length}
						</span>
					{:else}
						<span></span>
					{/if}

					<div class="lightbox__controls">
						<div class="lightbox__zoom-group" role="group" aria-label="Zoom controls">
							<button
								type="button"
								class="lightbox__tool"
								aria-label={i18n.t.gallery.zoomOut}
								disabled={zoom <= MIN_ZOOM}
								onclick={zoomOut}
							>
								<Minus size={17} weight="bold" />
							</button>

							<button
								type="button"
								class="lightbox__zoom-readout"
								aria-label={i18n.t.gallery.resetZoom}
								disabled={zoom === 1 && panX === 0 && panY === 0}
								onclick={resetZoom}
							>
								{zoomPercent}
							</button>

							<button
								type="button"
								class="lightbox__tool"
								aria-label={i18n.t.gallery.zoomIn}
								disabled={zoom >= MAX_ZOOM}
								onclick={zoomIn}
							>
								<Plus size={17} weight="bold" />
							</button>
						</div>

						<button
							type="button"
							class="lightbox__close"
							aria-label={i18n.t.gallery.closeFullscreen}
							onclick={closeLightbox}
						>
							<X size={20} weight="bold" />
						</button>
					</div>
				</div>

				{#if artwork.images.length > 1}
					<button
						type="button"
						class="lightbox__nav lightbox__nav--prev"
						aria-label={i18n.t.gallery.previousImage}
						onclick={prevImage}
					>
						<CaretLeft size={22} weight="bold" />
					</button>
				{/if}

				{#if activeImage}
					<div
						role="application"
						aria-label="{displayTitle} zoom viewport"
						class={[
							'lightbox__viewport',
							zoom > 1 && 'lightbox__viewport--zoomed',
							dragging && 'lightbox__viewport--dragging'
						]}
						bind:this={viewportEl}
						onwheel={handleWheel}
						ondblclick={toggleDoubleClickZoom}
						onpointerdown={handlePointerDown}
						onpointermove={handlePointerMove}
						onpointerup={handlePointerEnd}
						onpointercancel={handlePointerEnd}
					>
						{#key activeImage.url}
							<div
								class={[
									'lightbox__slide',
									imageDirection === 'next' && 'slide-from-right',
									imageDirection === 'prev' && 'slide-from-left'
								]}
							>
								<img
									class={['lightbox__img', dragging && 'lightbox__img--dragging']}
									src={activeImage.url}
									alt={activeImage.alt || displayTitle}
									draggable="false"
									style:transform="translate3d({panX}px, {panY}px, 0) scale({zoom})"
								/>
							</div>
						{/key}
					</div>
				{/if}

				{#if showPinchGuide}
					<div class="pinch-guide" aria-hidden="true">
						<svg class="pinch-guide__svg" viewBox="0 0 96 96" fill="none">
							<!-- Expanding / contracting circle -->
							<circle
								class="pinch-guide__ring"
								cx="48"
								cy="48"
								r="24"
								stroke="currentColor"
								stroke-width="2.5"
							/>
							<!-- Two finger dots on opposite diagonals -->
							<circle class="pinch-guide__dot pinch-guide__dot--ne" cx="57" cy="39" r="3.6" fill="currentColor" />
							<circle class="pinch-guide__dot pinch-guide__dot--sw" cx="39" cy="57" r="3.6" fill="currentColor" />
							<!-- Top-right outward arrow -->
							<g class="pinch-guide__arrow pinch-guide__arrow--ne" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
								<line x1="68" y1="28" x2="80" y2="16" />
								<polyline points="71,16 80,16 80,25" />
							</g>
							<!-- Bottom-left outward arrow -->
							<g class="pinch-guide__arrow pinch-guide__arrow--sw" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
								<line x1="28" y1="68" x2="16" y2="80" />
								<polyline points="16,71 16,80 25,80" />
							</g>
						</svg>
						<span class="pinch-guide__label">
							{i18n.pick('Pinch to zoom in/out', 'လက်နှစ်ချောင်းဖြင့် ချဲ့/ချုံ့ကြည့်ပါ')}
						</span>
					</div>
				{/if}

				{#if zoom > 1}
					<button
						type="button"
						class="lightbox__zoom-pill"
						aria-label={i18n.t.gallery.resetZoom}
						onclick={resetZoom}
					>
						{zoomPercent}
					</button>
				{/if}

				{#if artwork.images.length > 1}
					<button
						type="button"
						class="lightbox__nav lightbox__nav--next"
						aria-label={i18n.t.gallery.nextImage}
						onclick={nextImage}
					>
						<CaretRight size={22} weight="bold" />
					</button>
				{/if}
			</div>
		</dialog>

		<ArtworkShareModal
			bind:open={shareModalOpen}
			title={shareTitle}
			text={shareText}
			url={shareUrl}
			imageUrl={activeImage?.url ?? artwork.images[0]?.url ?? ''}
			{canNativeShare}
			onNativeShare={() => {
				shareModalOpen = false;
				triggerNativeShare();
			}}
		/>

		<Modal
			bind:open={inquireModalOpen}
			size="sm"
			title={i18n.t.gallery.inquireTitle}
			subtitle={i18n.t.gallery.inquireSubtitle}
		>
			<div class="inquire-modal">
				<div class="inquire-ref">
					{#if activeImage?.url}
						<img src={activeImage.url} alt="" class="inquire-ref__thumb" />
					{/if}
					<div class="inquire-ref__meta">
						<strong>{displayTitle}</strong>
						{#if displayPrice}
							<span>{displayPrice}</span>
						{:else if displayMedium}
							<span>{displayMedium}</span>
						{/if}
					</div>
					<Button variant="secondary" size="sm" onclick={copyArtworkReference}>
						{#if refCopied}
							<Check size={14} weight="bold" />
							<span>{i18n.t.gallery.copied}</span>
						{:else}
							<Copy size={14} />
							<span>{i18n.t.gallery.copyLink}</span>
						{/if}
					</Button>
				</div>

				{#if hasContactLinks}
					<div class="inquire-links">
						{#if studioSettings?.email}
							<a href={inquireMailHref} class="inquire-link">
								<span class="inquire-link__left">
									<span class="inquire-link__icon" aria-hidden="true">
										<EnvelopeSimple size={18} />
									</span>
									<strong>{studioSettings.email}</strong>
								</span>
								<ArrowUpRight size={16} />
							</a>
						{/if}

						{#each studioSettings?.socials ?? [] as social (social.id ?? social.url)}
							<a href={social.url} target="_blank" rel="noopener noreferrer" class="inquire-link">
								<span class="inquire-link__left">
									<span class="inquire-link__icon" aria-hidden="true">
										<SocialIcon icon={social.icon || social.platform} size={18} />
									</span>
									<span class="inquire-link__text">
										<strong>{social.label || getSocialIcon(social.icon || social.platform).name}</strong>
										{#if social.handle}
											<span class="inquire-link__handle">{social.handle}</span>
										{/if}
									</span>
								</span>
								<ArrowUpRight size={16} />
							</a>
						{/each}
					</div>
				{:else}
					<p class="inquire-empty">{i18n.t.gallery.inquireNoContacts}</p>
				{/if}
			</div>
		</Modal>
	{:else}
		<div class="detail-empty">
			<EmptyState title="Artwork not found" subtitle="This piece may have been moved or unpublished.">
				{#snippet icon()}
					<Images size={26} weight="duotone" />
				{/snippet}
				{#snippet action()}
					<Button href="/" variant="primary">Back to Gallery</Button>
				{/snippet}
			</EmptyState>
		</div>
	{/if}
</div>

<style>
	.detail-page {
		max-width: var(--container-max);
		margin: 0 auto;
		padding: 0 1rem 3rem;
		overflow-x: clip;
	}

	@media (min-width: 768px) {
		.detail-page {
			padding: 1.25rem 1rem 3rem;
		}
	}

	@media (min-width: 1024px) {
		.detail-page {
			padding: 1.5rem 1.75rem 3.5rem;
		}
	}

	.detail-topbar {
		position: sticky;
		top: 0;
		z-index: 30;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		height: var(--nav-height);
		margin: 0 -1rem 1rem;
		padding: 0 1rem;
		background-color: rgba(30, 30, 30, 0.88);
		backdrop-filter: blur(18px) saturate(150%);
		-webkit-backdrop-filter: blur(18px) saturate(150%);
	}

	.detail-topbar__actions {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}

	.back-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		color: var(--text-primary);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			transform var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
			border-color: var(--border-strong);
		}

		&:active {
			transform: scale(0.96);
		}
	}

	.mobile-lang-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 0.35rem;
		height: 36px;
		padding: 0 0.75rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		color: var(--text-secondary);
		font-size: var(--text-xs);
		font-weight: 500;
		white-space: nowrap;
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
			border-color: var(--border-strong);
		}
	}

	@media (min-width: 768px) {
		.detail-topbar {
			position: static;
			height: auto;
			margin: 0 0 1.25rem;
			padding: 0;
			background-color: transparent;
			backdrop-filter: none;
			-webkit-backdrop-filter: none;
			border-bottom: none;
		}

		.mobile-lang-btn {
			display: none;
		}
	}

	.detail-layout {
		display: grid;
		grid-template-columns: 1fr;
		gap: 2rem;
		align-items: start;
		transition: opacity var(--duration-fast) var(--ease-out);
	}

	.detail-layout--switching {
		opacity: 0.65;
	}

	.slide-from-right {
		animation: slideInFromRight 300ms var(--ease-out) both;
	}

	.slide-from-left {
		animation: slideInFromLeft 300ms var(--ease-out) both;
	}

	@keyframes slideInFromRight {
		from {
			opacity: 0;
			transform: translate3d(34px, 0, 0);
		}
		to {
			opacity: 1;
			transform: translate3d(0, 0, 0);
		}
	}

	@keyframes slideInFromLeft {
		from {
			opacity: 0;
			transform: translate3d(-34px, 0, 0);
		}
		to {
			opacity: 1;
			transform: translate3d(0, 0, 0);
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.slide-from-right,
		.slide-from-left {
			animation: fadeInSoft 180ms ease-out both;
		}
	}

	@keyframes fadeInSoft {
		from {
			opacity: 0;
		}
		to {
			opacity: 1;
		}
	}

	.lightbox__slide {
		display: flex;
		align-items: center;
		justify-content: center;
		width: 100%;
		height: 100%;
	}

	@media (min-width: 1200px) {
		.detail-layout {
			grid-template-columns: minmax(0, 1.55fr) minmax(300px, 0.85fr);
			gap: 2.75rem;
		}
	}

	.detail-media {
		display: flex;
		flex-direction: column;
		gap: 0.85rem;
	}

	.detail-frame {
		background-color: transparent;
	}

	.image-trigger {
		position: relative;
		display: block;
		width: 100%;
		padding: 0;
		cursor: zoom-in;
	}

	.image-trigger img {
		display: block;
		width: auto;
		height: auto;
		max-width: 100%;
		max-height: 78dvh;
		margin: 0 auto;
	}

	.image-trigger img.detail-img--hidden {
		opacity: 0;
	}

	.image-trigger__icon {
		position: absolute;
		right: 0.65rem;
		bottom: 0.65rem;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 34px;
		height: 34px;
		border-radius: var(--radius-pill);
		background-color: rgba(18, 18, 18, 0.72);
		backdrop-filter: blur(8px);
		color: #ffffff;
	}

	.thumb-strip {
		display: flex;
		gap: 0.6rem;
		overflow-x: auto;
		padding-bottom: 0.25rem;
	}

	.thumb-btn {
		width: 64px;
		height: 64px;
		border-radius: var(--radius-xs);
		overflow: hidden;
		border: 2px solid transparent;
		background-color: var(--bg-surface);
		flex-shrink: 0;
		opacity: 0.65;
		transition:
			opacity var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);

		&:hover {
			opacity: 1;
		}
	}

	.thumb-btn--active {
		opacity: 1;
		border-color: var(--color-primary);
	}

	.thumb-btn img {
		width: 100%;
		height: 100%;
		object-fit: cover;
	}

	.detail-info {
		display: flex;
		flex-direction: column;
		gap: 1.35rem;
		opacity: 1;
		transform: translate3d(0, 0, 0);
		transition:
			opacity 260ms var(--ease-out),
			transform 320ms var(--ease-out);
	}

	.detail-info--entering {
		opacity: 0;
		transform: translate3d(0, 12px, 0);
		transition: none;
	}

	.detail-head {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 0.5rem;
	}

	.detail-categories {
		display: flex;
		flex-wrap: wrap;
		gap: 0.4rem;
	}

	.detail-category {
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		padding: 0.22rem 0.65rem;
		border-radius: var(--radius-pill);
		background-color: var(--color-primary-soft);
		color: var(--color-primary);
	}

	:global(:lang(my)) .detail-category {
		letter-spacing: 0;
		text-transform: none;
	}

	.detail-info h1 {
		font-size: var(--text-2xl);
		font-weight: 700;
	}

	.detail-info h1.detail-title--untitled {
		font-style: italic;
		font-weight: 500;
		color: var(--text-muted);
	}

	.meta-list {
		display: flex;
		flex-direction: column;
		gap: 0.75rem;
		padding: 1.1rem 1.2rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-subtle);
	}

	.meta-list > div {
		display: flex;
		justify-content: space-between;
		gap: 1rem;
		font-size: var(--text-sm);
	}

	.meta-list dt {
		color: var(--text-muted);
		flex-shrink: 0;
	}

	.meta-list dd {
		color: var(--text-primary);
		text-align: right;
	}

	.detail-story-wrap {
		display: flex;
		flex-direction: column;
		gap: 0.5rem;
	}

	.detail-story-wrap h2 {
		font-size: var(--text-xs);
		font-weight: 600;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--text-muted);
	}

	:global(:lang(my)) .detail-story-wrap h2 {
		letter-spacing: 0;
		text-transform: none;
	}

	.detail-story {
		color: var(--text-secondary);
		line-height: 1.75;
		white-space: pre-line;
	}

	.neighbours {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding-top: 1rem;
		border-top: 1px solid var(--border-subtle);
	}

	.neighbour {
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
		min-height: 44px;
		padding: 0.5rem 0.9rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-surface);
		border: 1px solid var(--border-default);
		font-size: var(--text-sm);
		color: var(--text-secondary);
		transition:
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			color: var(--text-primary);
			border-color: var(--border-strong);
		}
	}

	.neighbour--next {
		margin-left: auto;
	}

	.neighbour__label {
		font-weight: 500;
		color: var(--text-primary);
	}

	.lightbox {
		width: 100vw;
		height: 100dvh;
		max-width: 100vw;
		max-height: 100dvh;
		margin: 0;
		padding: 0;
		border: none;
		background-color: #0b0b0b;
		color: var(--text-primary);
		overflow: hidden;
	}

	.lightbox::backdrop {
		background-color: rgba(8, 8, 8, 0.95);
	}

	.lightbox__stage {
		position: relative;
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 4.25rem 1rem calc(4.75rem + env(safe-area-inset-bottom));
		overflow: hidden;
	}

	@media (min-width: 768px) {
		.lightbox__stage {
			padding: 4.25rem 1rem 1.5rem;
		}
	}

	.lightbox__topbar {
		position: fixed;
		top: 0.85rem;
		left: 0.85rem;
		right: 0.85rem;
		z-index: 3;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		pointer-events: none;
	}

	.lightbox__counter {
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		height: 36px;
		padding: 0 0.85rem;
		border-radius: var(--radius-pill);
		background-color: rgba(38, 38, 38, 0.88);
		backdrop-filter: blur(10px);
		border: 1px solid var(--border-default);
		font-size: var(--text-xs);
		font-weight: 600;
		color: var(--text-secondary);
		font-variant-numeric: tabular-nums;
	}

	.lightbox__controls {
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		gap: 0.5rem;
	}

	.lightbox__zoom-group {
		position: fixed;
		right: 0.85rem;
		bottom: calc(1rem + env(safe-area-inset-bottom));
		z-index: 3;
		display: inline-flex;
		align-items: center;
		border-radius: var(--radius-pill);
		background-color: rgba(38, 38, 38, 0.9);
		backdrop-filter: blur(10px);
		border: 1px solid var(--border-default);
		overflow: hidden;
	}

	@media (min-width: 768px) {
		.lightbox__zoom-group {
			position: static;
			right: auto;
			bottom: auto;
		}
	}

	.lightbox__tool {
		width: 44px;
		height: 44px;
		color: var(--text-primary);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition: background-color var(--duration-fast) var(--ease-out);

		&:hover:not(:disabled) {
			background-color: var(--bg-elevated);
		}

		&:disabled {
			opacity: 0.35;
			cursor: not-allowed;
		}
	}

	.lightbox__zoom-readout {
		min-width: 58px;
		height: 44px;
		padding: 0 0.4rem;
		font-size: var(--text-xs);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--text-primary);
		border-inline: 1px solid var(--border-subtle);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover:not(:disabled) {
			background-color: var(--bg-elevated);
			color: var(--color-primary);
		}

		&:disabled {
			color: var(--text-secondary);
			cursor: default;
		}
	}

	.lightbox__close {
		width: 44px;
		height: 44px;
		border-radius: var(--radius-pill);
		background-color: rgba(38, 38, 38, 0.9);
		backdrop-filter: blur(10px);
		border: 1px solid var(--border-default);
		color: var(--text-primary);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition: background-color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
		}
	}

	.lightbox__viewport {
		width: 100%;
		height: 100%;
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		cursor: zoom-in;
		touch-action: pinch-zoom;
		user-select: none;
	}

	.lightbox__viewport--zoomed {
		cursor: grab;
		touch-action: none;
	}

	.lightbox__viewport--dragging {
		cursor: grabbing;
	}

	.lightbox__img {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
		transform-origin: center center;
		transition: transform 0.16s var(--ease-out);
		will-change: transform;
	}

	.lightbox__img--dragging {
		transition: none;
	}

	@media (prefers-reduced-motion: reduce) {
		.lightbox__img {
			transition: none;
		}
	}

	.lightbox__nav {
		position: fixed;
		top: 50%;
		transform: translateY(-50%);
		z-index: 3;
		width: 44px;
		height: 44px;
		border-radius: var(--radius-pill);
		background-color: rgba(38, 38, 38, 0.88);
		backdrop-filter: blur(10px);
		border: 1px solid var(--border-default);
		color: var(--text-primary);
		display: inline-flex;
		align-items: center;
		justify-content: center;

		&:hover {
			background-color: var(--bg-elevated);
		}
	}

	.lightbox__nav--prev {
		left: 0.85rem;
	}

	.lightbox__nav--next {
		right: 0.85rem;
	}

	.detail-skeleton {
		height: 60dvh;
		border-radius: var(--radius-lg);
		background-color: var(--bg-surface);
	}

	.detail-empty {
		max-width: 440px;
		margin: 3rem auto 0;
	}

	.meta-list dd.meta-status {
		font-weight: 600;
	}

	.meta-list dd.meta-status--available {
		color: #2dd4bf;
	}

	.meta-list dd.meta-status--sold {
		color: #e53935;
	}

	.meta-list dd.meta-status--reserved,
	.meta-list dd.meta-status--not_for_sale {
		color: var(--text-muted);
	}

	@media (pointer: coarse), (max-width: 767px) {
		.lightbox__zoom-group {
			display: none;
		}
	}

	.meta-price {
		color: var(--color-primary);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.detail-inquire {
		display: flex;
		flex-wrap: wrap;
		gap: 0.65rem;
		width: 100%;
	}

	.detail-inquire :global(button) {
		width: 100%;
	}

	@media (min-width: 768px) {
		.detail-inquire {
			width: auto;
		}

		.detail-inquire :global(button) {
			width: auto;
		}
	}

	.inquire-modal {
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.inquire-ref {
		display: flex;
		align-items: center;
		gap: 0.75rem;
		padding: 0.75rem;
		border-radius: var(--radius-md);
		background-color: var(--bg-base);
		border: 1px solid var(--border-subtle);
	}

	.inquire-ref__thumb {
		width: 44px;
		height: 44px;
		border-radius: var(--radius-xs);
		object-fit: cover;
		flex-shrink: 0;
		border: 1px solid var(--border-subtle);
	}

	.inquire-ref__meta {
		flex: 1;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 0.15rem;
	}

	.inquire-ref__meta strong {
		font-size: var(--text-sm);
		font-weight: 600;
		color: var(--text-primary);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.inquire-ref__meta span {
		font-size: var(--text-xs);
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.inquire-links {
		display: flex;
		flex-direction: column;
		background-color: var(--bg-base);
		border: 1px solid var(--border-subtle);
		border-radius: var(--radius-md);
		overflow: hidden;
	}

	.inquire-link {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.75rem;
		padding: 0.85rem 1rem;
		color: var(--text-primary);
		font-size: var(--text-sm);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			background-color: var(--bg-elevated);
			color: var(--color-primary);
		}
	}

	.inquire-link + .inquire-link {
		border-top: 1px solid var(--border-subtle);
	}

	.inquire-link__left {
		display: inline-flex;
		align-items: center;
		gap: 0.65rem;
		min-width: 0;
	}

	.inquire-link__icon {
		display: inline-flex;
		align-items: center;
		color: var(--text-secondary);
		flex-shrink: 0;
	}

	.inquire-link__text {
		display: flex;
		align-items: baseline;
		gap: 0.45rem;
		min-width: 0;
	}

	.inquire-link__handle {
		font-size: var(--text-xs);
		color: var(--text-muted);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.inquire-empty {
		font-size: var(--text-sm);
		color: var(--text-muted);
		text-align: center;
		padding: 1rem 0;
	}

	/* Pinch-to-zoom animated guide (mobile/touch first load) */
	.pinch-guide {
		position: absolute;
		left: 50%;
		top: 50%;
		transform: translate(-50%, -50%);
		z-index: 6;
		pointer-events: none;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0.65rem;
		padding: 1rem 1.35rem 0.95rem;
		border-radius: var(--radius-lg);
		background: rgba(15, 15, 16, 0.72);
		backdrop-filter: blur(14px);
		-webkit-backdrop-filter: blur(14px);
		border: 1px solid rgba(255, 255, 255, 0.14);
		box-shadow: 0 12px 36px rgba(0, 0, 0, 0.45);
		color: var(--color-primary);
		animation: pinchGuideIn 3.4s var(--ease-out) both;
	}

	.pinch-guide__svg {
		width: 78px;
		height: 78px;
		overflow: visible;
	}

	.pinch-guide__ring {
		transform-origin: 48px 48px;
		animation: pinchRing 1.6s ease-in-out infinite;
	}

	.pinch-guide__dot--ne {
		animation: pinchMoveNE 1.6s ease-in-out infinite;
	}

	.pinch-guide__dot--sw {
		animation: pinchMoveSW 1.6s ease-in-out infinite;
	}

	.pinch-guide__arrow--ne {
		animation: pinchArrowNE 1.6s ease-in-out infinite;
	}

	.pinch-guide__arrow--sw {
		animation: pinchArrowSW 1.6s ease-in-out infinite;
	}

	.pinch-guide__label {
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--text-primary);
		letter-spacing: 0.01em;
		white-space: nowrap;
	}

	.lightbox__zoom-pill {
		position: absolute;
		left: 50%;
		bottom: max(1.25rem, env(safe-area-inset-bottom));
		transform: translateX(-50%);
		z-index: 6;
		padding: 0.38rem 0.9rem;
		border-radius: var(--radius-pill);
		background: rgba(15, 15, 16, 0.72);
		backdrop-filter: blur(12px);
		-webkit-backdrop-filter: blur(12px);
		border: 1px solid rgba(255, 255, 255, 0.14);
		color: var(--text-primary);
		font-size: var(--text-xs);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.02em;
		box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out);

		&:hover {
			background: rgba(24, 24, 27, 0.86);
			border-color: rgba(255, 255, 255, 0.24);
		}
	}

	@keyframes pinchGuideIn {
		0% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.92);
		}
		12%,
		82% {
			opacity: 1;
			transform: translate(-50%, -50%) scale(1);
		}
		100% {
			opacity: 0;
			transform: translate(-50%, -50%) scale(0.95);
		}
	}

	@keyframes pinchRing {
		0%,
		100% {
			transform: scale(0.78);
			opacity: 0.85;
		}
		50% {
			transform: scale(1.1);
			opacity: 1;
		}
	}

	@keyframes pinchMoveNE {
		0%,
		100% {
			transform: translate(-3px, 3px);
		}
		50% {
			transform: translate(5px, -5px);
		}
	}

	@keyframes pinchMoveSW {
		0%,
		100% {
			transform: translate(3px, -3px);
		}
		50% {
			transform: translate(-5px, 5px);
		}
	}

	@keyframes pinchArrowNE {
		0%,
		100% {
			transform: translate(-3px, 3px);
			opacity: 0.45;
		}
		50% {
			transform: translate(4px, -4px);
			opacity: 1;
		}
	}

	@keyframes pinchArrowSW {
		0%,
		100% {
			transform: translate(3px, -3px);
			opacity: 0.45;
		}
		50% {
			transform: translate(-4px, 4px);
			opacity: 1;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.pinch-guide,
		.pinch-guide__ring,
		.pinch-guide__dot--ne,
		.pinch-guide__dot--sw,
		.pinch-guide__arrow--ne,
		.pinch-guide__arrow--sw {
			animation: none;
		}
	}
</style>
