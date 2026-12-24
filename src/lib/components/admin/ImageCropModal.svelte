<script lang="ts">
	import { tick } from 'svelte';
	import ArrowCounterClockwise from 'phosphor-svelte/lib/ArrowCounterClockwise';
	import ArrowClockwise from 'phosphor-svelte/lib/ArrowClockwise';
	import FlipHorizontal from 'phosphor-svelte/lib/FlipHorizontal';
	import FlipVertical from 'phosphor-svelte/lib/FlipVertical';
	import ArrowsClockwise from 'phosphor-svelte/lib/ArrowsClockwise';
	import Check from 'phosphor-svelte/lib/Check';
	import Modal from '$components/ui/Modal.svelte';
	import Button from '$components/ui/Button.svelte';

	export type AspectId = 'free' | 'original' | '1:1' | '4:5' | '3:4' | '4:3' | '16:9' | '2:1';

	interface AspectOption {
		id: AspectId;
		label: string;
		ratio: number | null;
	}

	const ASPECT_OPTIONS: AspectOption[] = [
		{ id: 'free', label: 'Free', ratio: null },
		{ id: 'original', label: 'Original', ratio: null },
		{ id: '1:1', label: '1:1', ratio: 1 },
		{ id: '4:5', label: '4:5', ratio: 4 / 5 },
		{ id: '3:4', label: '3:4', ratio: 3 / 4 },
		{ id: '4:3', label: '4:3', ratio: 4 / 3 },
		{ id: '16:9', label: '16:9', ratio: 16 / 9 },
		{ id: '2:1', label: '2:1', ratio: 2 }
	];

	type DragMode = 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'n' | 's' | 'e' | 'w';

	interface CropRect {
		x: number;
		y: number;
		w: number;
		h: number;
	}

	interface Props {
		open: boolean;
		file: File | null;
		defaultAspect?: AspectId;
		lockedAspect?: AspectId;
		queueLabel?: string;
		confirmLabel?: string;
		busy?: boolean;
		onconfirm: (croppedFile: File) => void | Promise<void>;
		onuseoriginal?: (originalFile: File) => void | Promise<void>;
		oncancel: () => void;
	}

	let {
		open = $bindable(false),
		file,
		defaultAspect = 'free',
		lockedAspect,
		queueLabel = '',
		confirmLabel = 'Crop & Upload',
		busy = false,
		onconfirm,
		onuseoriginal,
		oncancel
	}: Props = $props();

	const initialAspect = $derived<AspectId>(lockedAspect ?? defaultAspect);
	const visibleAspectOptions = $derived(
		lockedAspect ? ASPECT_OPTIONS.filter((opt) => opt.id === lockedAspect) : ASPECT_OPTIONS
	);

	let sourceImg = $state<HTMLImageElement | null>(null);
	let origW = $state(0);
	let origH = $state(0);
	let loadingImage = $state(false);
	let exporting = $state(false);

	let aspect = $state<AspectId>('free');
	let quarterTurns = $state(0);
	let fineAngle = $state(0);
	let flipH = $state(false);
	let flipV = $state(false);
	let crop = $state<CropRect>({ x: 0, y: 0, w: 1, h: 1 });

	let canvasEl = $state<HTMLCanvasElement | null>(null);
	let frameEl = $state<HTMLDivElement | null>(null);

	let dragMode: DragMode | null = null;
	let dragStartX = 0;
	let dragStartY = 0;
	let dragStartCrop: CropRect = { x: 0, y: 0, w: 1, h: 1 };
	let dragFrameW = 1;
	let dragFrameH = 1;

	const totalAngleDeg = $derived(quarterTurns + fineAngle);
	const totalAngleRad = $derived((totalAngleDeg * Math.PI) / 180);

	const rotBounds = $derived.by(() => {
		if (!origW || !origH) return { w: 1, h: 1 };
		const c = Math.abs(Math.cos(totalAngleRad));
		const s = Math.abs(Math.sin(totalAngleRad));
		return {
			w: Math.max(1, Math.ceil(origW * c + origH * s)),
			h: Math.max(1, Math.ceil(origW * s + origH * c))
		};
	});

	const activeRatio = $derived.by(() => {
		if (aspect === 'free') return null;
		if (aspect === 'original') {
			return rotBounds.w / rotBounds.h;
		}
		return ASPECT_OPTIONS.find((opt) => opt.id === aspect)?.ratio ?? null;
	});

	const outputDimensions = $derived({
		w: Math.max(1, Math.round(crop.w * rotBounds.w)),
		h: Math.max(1, Math.round(crop.h * rotBounds.h))
	});

	const hasChanges = $derived(
		quarterTurns !== 0 ||
			fineAngle !== 0 ||
			flipH ||
			flipV ||
			crop.x > 0.001 ||
			crop.y > 0.001 ||
			crop.w < 0.999 ||
			crop.h < 0.999
	);

	// Load image whenever `file` changes while open
	$effect(() => {
		const currentFile = file;
		if (!open || !currentFile) {
			sourceImg = null;
			origW = 0;
			origH = 0;
			return;
		}

		let cancelled = false;
		loadingImage = true;
		const objectUrl = URL.createObjectURL(currentFile);
		const img = new Image();

		img.onload = async () => {
			if (cancelled) {
				URL.revokeObjectURL(objectUrl);
				return;
			}
			sourceImg = img;
			origW = img.naturalWidth;
			origH = img.naturalHeight;
			quarterTurns = 0;
			fineAngle = 0;
			flipH = false;
			flipV = false;
			aspect = initialAspect;
			loadingImage = false;
			await tick();
			applyAspectCrop(initialAspect, img.naturalWidth, img.naturalHeight);
			URL.revokeObjectURL(objectUrl);
		};

		img.onerror = () => {
			URL.revokeObjectURL(objectUrl);
			loadingImage = false;
		};

		img.src = objectUrl;

		return () => {
			cancelled = true;
		};
	});

	// Draw transformed preview whenever image or transform changes
	$effect(() => {
		const img = sourceImg;
		const canvas = canvasEl;
		const rw = rotBounds.w;
		const rh = rotBounds.h;
		const rad = totalAngleRad;
		const fh = flipH;
		const fv = flipV;

		if (!img || !canvas || !origW || !origH) return;

		const maxPreview = 1000;
		const scale = Math.min(1, maxPreview / Math.max(rw, rh));
		const cw = Math.max(1, Math.round(rw * scale));
		const ch = Math.max(1, Math.round(rh * scale));

		if (canvas.width !== cw || canvas.height !== ch) {
			canvas.width = cw;
			canvas.height = ch;
		}

		const ctx = canvas.getContext('2d');
		if (!ctx) return;

		ctx.clearRect(0, 0, cw, ch);
		ctx.save();
		ctx.translate(cw / 2, ch / 2);
		ctx.scale(scale, scale);
		ctx.rotate(rad);
		ctx.scale(fh ? -1 : 1, fv ? -1 : 1);
		ctx.drawImage(img, -origW / 2, -origH / 2, origW, origH);
		ctx.restore();
	});

	function applyAspectCrop(targetAspect: AspectId, bw = rotBounds.w, bh = rotBounds.h) {
		aspect = targetAspect;
		if (targetAspect === 'free') {
			crop = { x: 0, y: 0, w: 1, h: 1 };
			return;
		}

		const targetRatio =
			targetAspect === 'original'
				? bw / bh
				: (ASPECT_OPTIONS.find((opt) => opt.id === targetAspect)?.ratio ?? null);

		if (!targetRatio || !bw || !bh) {
			crop = { x: 0, y: 0, w: 1, h: 1 };
			return;
		}

		const imgRatio = bw / bh;
		let w: number;
		let h: number;

		if (imgRatio > targetRatio) {
			// Image wider than target -> fit height
			w = targetRatio / imgRatio;
			h = 1;
		} else {
			// Image taller than target -> fit width
			w = 1;
			h = imgRatio / targetRatio;
		}

		crop = {
			x: (1 - w) / 2,
			y: (1 - h) / 2,
			w,
			h
		};
	}

	function rotateBy(delta: -90 | 90) {
		quarterTurns = (quarterTurns + delta + 360) % 360;
		// Re-fit locked aspect ratio after 90-degree swap
		if (aspect !== 'free') {
			const nextRad = ((quarterTurns + fineAngle) * Math.PI) / 180;
			const c = Math.abs(Math.cos(nextRad));
			const s = Math.abs(Math.sin(nextRad));
			const nextW = Math.max(1, Math.ceil(origW * c + origH * s));
			const nextH = Math.max(1, Math.ceil(origW * s + origH * c));
			applyAspectCrop(aspect, nextW, nextH);
		} else {
			crop = { x: 0, y: 0, w: 1, h: 1 };
		}
	}

	function handleFineAngleInput(e: Event) {
		fineAngle = Number((e.currentTarget as HTMLInputElement).value);
		if (aspect !== 'free') {
			const nextRad = ((quarterTurns + fineAngle) * Math.PI) / 180;
			const c = Math.abs(Math.cos(nextRad));
			const s = Math.abs(Math.sin(nextRad));
			const nextW = Math.max(1, Math.ceil(origW * c + origH * s));
			const nextH = Math.max(1, Math.ceil(origW * s + origH * c));
			applyAspectCrop(aspect, nextW, nextH);
		}
	}

	function resetAll() {
		quarterTurns = 0;
		fineAngle = 0;
		flipH = false;
		flipV = false;
		applyAspectCrop(initialAspect, origW, origH);
	}

	function startDrag(mode: DragMode, e: PointerEvent) {
		if (!frameEl || (e.pointerType === 'mouse' && e.button !== 0)) return;
		e.preventDefault();
		e.stopPropagation();

		const rect = frameEl.getBoundingClientRect();
		dragMode = mode;
		dragStartX = e.clientX;
		dragStartY = e.clientY;
		dragStartCrop = { ...crop };
		dragFrameW = Math.max(1, rect.width);
		dragFrameH = Math.max(1, rect.height);
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	}

	function onDragMove(e: PointerEvent) {
		if (!dragMode) return;
		e.preventDefault();

		const dxPx = e.clientX - dragStartX;
		const dyPx = e.clientY - dragStartY;
		const dx = dxPx / dragFrameW;
		const dy = dyPx / dragFrameH;

		const minW = Math.min(0.4, 44 / dragFrameW);
		const minH = Math.min(0.4, 44 / dragFrameH);
		const s = dragStartCrop;

		if (dragMode === 'move') {
			crop = {
				x: Math.max(0, Math.min(1 - s.w, s.x + dx)),
				y: Math.max(0, Math.min(1 - s.h, s.y + dy)),
				w: s.w,
				h: s.h
			};
			return;
		}

		const ratio = activeRatio;

		if (!ratio) {
			// Free resize
			let left = s.x;
			let top = s.y;
			let right = s.x + s.w;
			let bottom = s.y + s.h;

			if (dragMode.includes('w')) left = Math.max(0, Math.min(right - minW, s.x + dx));
			if (dragMode.includes('e')) right = Math.min(1, Math.max(left + minW, s.x + s.w + dx));
			if (dragMode.includes('n')) top = Math.max(0, Math.min(bottom - minH, s.y + dy));
			if (dragMode.includes('s')) bottom = Math.min(1, Math.max(top + minH, s.y + s.h + dy));

			crop = {
				x: left,
				y: top,
				w: right - left,
				h: bottom - top
			};
			return;
		}

		// Locked aspect ratio resize (computed in pixels for exact visual proportion)
		const startLeftPx = s.x * dragFrameW;
		const startTopPx = s.y * dragFrameH;
		const startRightPx = (s.x + s.w) * dragFrameW;
		const startBottomPx = (s.y + s.h) * dragFrameH;
		const minWPx = Math.max(40, 40 * ratio);
		const minHPx = minWPx / ratio;

		let anchorX = startLeftPx;
		let anchorY = startTopPx;
		let dirX = 1; // +1 expands right, -1 expands left
		let dirY = 1; // +1 expands down, -1 expands up

		if (dragMode === 'se') {
			anchorX = startLeftPx;
			anchorY = startTopPx;
			dirX = 1;
			dirY = 1;
		} else if (dragMode === 'sw') {
			anchorX = startRightPx;
			anchorY = startTopPx;
			dirX = -1;
			dirY = 1;
		} else if (dragMode === 'ne') {
			anchorX = startLeftPx;
			anchorY = startBottomPx;
			dirX = 1;
			dirY = -1;
		} else if (dragMode === 'nw') {
			anchorX = startRightPx;
			anchorY = startBottomPx;
			dirX = -1;
			dirY = -1;
		} else if (dragMode === 'e' || dragMode === 'w') {
			const isWest = dragMode === 'w';
			anchorX = isWest ? startRightPx : startLeftPx;
			const centerY = (startTopPx + startBottomPx) / 2;
			const rawW = isWest ? startRightPx - (startLeftPx + dxPx) : startRightPx + dxPx - startLeftPx;
			const maxWByX = isWest ? anchorX : dragFrameW - anchorX;
			const maxHByY = Math.min(centerY, dragFrameH - centerY) * 2;
			const maxW = Math.min(maxWByX, maxHByY * ratio);
			const nextW = Math.max(minWPx, Math.min(maxW, rawW));
			const nextH = nextW / ratio;
			const nextLeft = isWest ? anchorX - nextW : anchorX;
			const nextTop = centerY - nextH / 2;
			crop = {
				x: nextLeft / dragFrameW,
				y: nextTop / dragFrameH,
				w: nextW / dragFrameW,
				h: nextH / dragFrameH
			};
			return;
		} else if (dragMode === 'n' || dragMode === 's') {
			const isNorth = dragMode === 'n';
			anchorY = isNorth ? startBottomPx : startTopPx;
			const centerX = (startLeftPx + startRightPx) / 2;
			const rawH = isNorth ? startBottomPx - (startTopPx + dyPx) : startBottomPx + dyPx - startTopPx;
			const maxHByY = isNorth ? anchorY : dragFrameH - anchorY;
			const maxWByX = Math.min(centerX, dragFrameW - centerX) * 2;
			const maxH = Math.min(maxHByY, maxWByX / ratio);
			const nextH = Math.max(minHPx, Math.min(maxH, rawH));
			const nextW = nextH * ratio;
			const nextLeft = centerX - nextW / 2;
			const nextTop = isNorth ? anchorY - nextH : anchorY;
			crop = {
				x: nextLeft / dragFrameW,
				y: nextTop / dragFrameH,
				w: nextW / dragFrameW,
				h: nextH / dragFrameH
			};
			return;
		}

		// Corner locked resize
		const proposedW =
			dirX === 1 ? startRightPx + dxPx - anchorX : anchorX - (startLeftPx + dxPx);
		const proposedH =
			dirY === 1 ? startBottomPx + dyPx - anchorY : anchorY - (startTopPx + dyPx);

		const useWidth = Math.abs(dxPx) >= Math.abs(dyPx);
		let nextW = useWidth ? proposedW : proposedH * ratio;
		const maxWByX = dirX === 1 ? dragFrameW - anchorX : anchorX;
		const maxHByY = dirY === 1 ? dragFrameH - anchorY : anchorY;
		const maxW = Math.min(maxWByX, maxHByY * ratio);

		nextW = Math.max(minWPx, Math.min(maxW, nextW));
		const nextH = nextW / ratio;

		const nextLeft = dirX === 1 ? anchorX : anchorX - nextW;
		const nextTop = dirY === 1 ? anchorY : anchorY - nextH;

		crop = {
			x: Math.max(0, nextLeft / dragFrameW),
			y: Math.max(0, nextTop / dragFrameH),
			w: Math.min(1, nextW / dragFrameW),
			h: Math.min(1, nextH / dragFrameH)
		};
	}

	function endDrag() {
		dragMode = null;
	}

	async function handleConfirm() {
		if (!file || !sourceImg || exporting || busy) return;

		// Fast path: untouched image -> pass original file directly
		if (!hasChanges) {
			await onconfirm(file);
			return;
		}

		exporting = true;
		try {
			const rw = rotBounds.w;
			const rh = rotBounds.h;
			const outX = Math.round(crop.x * rw);
			const outY = Math.round(crop.y * rh);
			const outW = Math.max(1, Math.round(crop.w * rw));
			const outH = Math.max(1, Math.round(crop.h * rh));

			const maxDim = 2000;
			const exportScale = Math.min(1, maxDim / Math.max(outW, outH));
			const finalW = Math.max(1, Math.round(outW * exportScale));
			const finalH = Math.max(1, Math.round(outH * exportScale));

			const outCanvas = document.createElement('canvas');
			outCanvas.width = finalW;
			outCanvas.height = finalH;
			const ctx = outCanvas.getContext('2d');
			if (!ctx) throw new Error('Could not initialize export canvas');

			ctx.imageSmoothingEnabled = true;
			ctx.imageSmoothingQuality = 'high';
			ctx.scale(exportScale, exportScale);
			ctx.translate(rw / 2 - outX, rh / 2 - outY);
			ctx.rotate(totalAngleRad);
			ctx.scale(flipH ? -1 : 1, flipV ? -1 : 1);
			ctx.drawImage(sourceImg, -origW / 2, -origH / 2, origW, origH);

			const blob = await new Promise<Blob>((resolve, reject) => {
				outCanvas.toBlob(
					(b) => (b ? resolve(b) : reject(new Error('Failed to export cropped image'))),
					'image/webp',
					0.92
				);
			});

			const baseName = file.name.replace(/\.[^.]+$/, '');
			const croppedFile = new File([blob], `${baseName || 'cropped'}.webp`, {
				type: 'image/webp'
			});

			await onconfirm(croppedFile);
		} finally {
			exporting = false;
		}
	}

	async function handleUseOriginal() {
		if (!file || exporting || busy) return;
		if (onuseoriginal) {
			await onuseoriginal(file);
		} else {
			await onconfirm(file);
		}
	}

	function formatShortFilename(name: string): string {
		if (name.length <= 28) return name;
		const dot = name.lastIndexOf('.');
		const ext = dot > 0 && name.length - dot <= 6 ? name.slice(dot) : '';
		const base = ext ? name.slice(0, dot) : name;
		return `${base.slice(0, 14)}…${base.slice(-6)}${ext}`;
	}

	function handleModalClose() {
		if (!exporting && !busy) {
			oncancel();
		}
	}
</script>

<Modal
	bind:open
	size="xl"
	title={queueLabel ? `Crop & Adjust (${queueLabel})` : 'Crop & Adjust Image'}
	subtitle={file
		? `${formatShortFilename(file.name)} · Output ${outputDimensions.w} × ${outputDimensions.h}px`
		: ''}
	onclose={handleModalClose}
>
	<div class="cropper">
		<div class="crop-stage">
			{#if loadingImage}
				<p class="stage-loading">Loading image...</p>
			{:else if sourceImg}
				<div class="crop-frame" bind:this={frameEl}>
					<canvas class="crop-canvas" bind:this={canvasEl}></canvas>

					<div
						class="crop-box"
						role="application"
						aria-label="Crop selection area"
						style:left="{crop.x * 100}%"
						style:top="{crop.y * 100}%"
						style:width="{crop.w * 100}%"
						style:height="{crop.h * 100}%"
						onpointerdown={(e) => startDrag('move', e)}
						onpointermove={onDragMove}
						onpointerup={endDrag}
						onpointercancel={endDrag}
					>
						<div class="crop-grid" aria-hidden="true">
							<span class="crop-grid__v crop-grid__v--1"></span>
							<span class="crop-grid__v crop-grid__v--2"></span>
							<span class="crop-grid__h crop-grid__h--1"></span>
							<span class="crop-grid__h crop-grid__h--2"></span>
						</div>

						<!-- Corner handles -->
						<button
							type="button"
							class="handle handle--nw"
							aria-label="Resize top left"
							onpointerdown={(e) => startDrag('nw', e)}
							onpointermove={onDragMove}
							onpointerup={endDrag}
							onpointercancel={endDrag}
						></button>
						<button
							type="button"
							class="handle handle--ne"
							aria-label="Resize top right"
							onpointerdown={(e) => startDrag('ne', e)}
							onpointermove={onDragMove}
							onpointerup={endDrag}
							onpointercancel={endDrag}
						></button>
						<button
							type="button"
							class="handle handle--sw"
							aria-label="Resize bottom left"
							onpointerdown={(e) => startDrag('sw', e)}
							onpointermove={onDragMove}
							onpointerup={endDrag}
							onpointercancel={endDrag}
						></button>
						<button
							type="button"
							class="handle handle--se"
							aria-label="Resize bottom right"
							onpointerdown={(e) => startDrag('se', e)}
							onpointermove={onDragMove}
							onpointerup={endDrag}
							onpointercancel={endDrag}
						></button>

						<!-- Edge handles -->
						<button
							type="button"
							class="handle-edge handle-edge--n"
							aria-label="Resize top edge"
							onpointerdown={(e) => startDrag('n', e)}
							onpointermove={onDragMove}
							onpointerup={endDrag}
							onpointercancel={endDrag}
						></button>
						<button
							type="button"
							class="handle-edge handle-edge--s"
							aria-label="Resize bottom edge"
							onpointerdown={(e) => startDrag('s', e)}
							onpointermove={onDragMove}
							onpointerup={endDrag}
							onpointercancel={endDrag}
						></button>
						<button
							type="button"
							class="handle-edge handle-edge--w"
							aria-label="Resize left edge"
							onpointerdown={(e) => startDrag('w', e)}
							onpointermove={onDragMove}
							onpointerup={endDrag}
							onpointercancel={endDrag}
						></button>
						<button
							type="button"
							class="handle-edge handle-edge--e"
							aria-label="Resize right edge"
							onpointerdown={(e) => startDrag('e', e)}
							onpointermove={onDragMove}
							onpointerup={endDrag}
							onpointercancel={endDrag}
						></button>
					</div>
				</div>
			{/if}
		</div>

		<div class="controls-panel">
			<div class="control-group">
				<span class="control-label">Aspect Ratio</span>
				<div class="ratio-pills" role="group" aria-label="Crop aspect ratio">
					{#each visibleAspectOptions as opt (opt.id)}
						<button
							type="button"
							class={['ratio-pill', aspect === opt.id && 'ratio-pill--active']}
							aria-pressed={aspect === opt.id}
							onclick={() => applyAspectCrop(opt.id)}
						>
							{opt.label}
						</button>
					{/each}
				</div>
			</div>

			<div class="transform-row">
				<div class="control-group">
					<span class="control-label">Rotate & Flip</span>
					<div class="tool-buttons">
						<button
							type="button"
							class="tool-btn"
							aria-label="Rotate 90 degrees left"
							title="Rotate left 90°"
							onclick={() => rotateBy(-90)}
						>
							<ArrowCounterClockwise size={17} weight="bold" />
						</button>
						<button
							type="button"
							class="tool-btn"
							aria-label="Rotate 90 degrees right"
							title="Rotate right 90°"
							onclick={() => rotateBy(90)}
						>
							<ArrowClockwise size={17} weight="bold" />
						</button>
						<button
							type="button"
							class={['tool-btn', flipH && 'tool-btn--active']}
							aria-label="Flip horizontally"
							aria-pressed={flipH}
							title="Flip horizontal"
							onclick={() => (flipH = !flipH)}
						>
							<FlipHorizontal size={17} weight="bold" />
						</button>
						<button
							type="button"
							class={['tool-btn', flipV && 'tool-btn--active']}
							aria-label="Flip vertically"
							aria-pressed={flipV}
							title="Flip vertical"
							onclick={() => (flipV = !flipV)}
						>
							<FlipVertical size={17} weight="bold" />
						</button>
						<button
							type="button"
							class="tool-btn"
							aria-label="Reset crop and rotation"
							title="Reset all"
							onclick={resetAll}
						>
							<ArrowsClockwise size={17} weight="bold" />
						</button>
					</div>
				</div>

				<div class="control-group control-group--grow">
					<div class="straighten-head">
						<label class="control-label" for="crop-straighten">Straighten</label>
						<span class="angle-readout">{fineAngle > 0 ? `+${fineAngle}` : fineAngle}°</span>
					</div>
					<input
						id="crop-straighten"
						class="angle-slider"
						type="range"
						min="-45"
						max="45"
						step="1"
						value={fineAngle}
						oninput={handleFineAngleInput}
					/>
				</div>
			</div>
		</div>
	</div>

	{#snippet footer()}
		<div class="footer-left">
			{#if !lockedAspect}
				<Button variant="ghost" size="sm" disabled={exporting || busy} onclick={handleUseOriginal}>
					Skip Crop
				</Button>
			{/if}
		</div>
		<div class="footer-right">
			<Button variant="ghost" size="sm" disabled={exporting || busy} onclick={oncancel}>
				Cancel
			</Button>
			<Button
				variant="primary"
				size="sm"
				loading={exporting || busy}
				disabled={!sourceImg}
				onclick={handleConfirm}
			>
				<Check size={15} weight="bold" />
				<span>{confirmLabel}</span>
			</Button>
		</div>
	{/snippet}
</Modal>

<style>
	.cropper {
		width: 100%;
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 1rem;
	}

	.crop-stage {
		position: relative;
		width: 100%;
		min-width: 0;
		min-height: 200px;
		max-height: 44dvh;
		padding: 0.65rem;
		border-radius: var(--radius-md);
		background-color: #121212;
		border: 1px solid var(--border-subtle);
		display: flex;
		align-items: center;
		justify-content: center;
		overflow: hidden;
		user-select: none;
	}

	.stage-loading {
		font-size: var(--text-sm);
		color: var(--text-muted);
	}

	.crop-frame {
		position: relative;
		display: inline-flex;
		min-width: 0;
		max-width: 100%;
		max-height: calc(44dvh - 1.3rem);
		overflow: hidden;
		line-height: 0;
		border-radius: 4px;
	}

	.crop-canvas {
		display: block;
		max-width: 100%;
		max-height: calc(44dvh - 1.3rem);
		width: auto;
		height: auto;
	}

	.crop-box {
		position: absolute;
		border: 1.5px solid var(--color-primary);
		box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.62);
		cursor: move;
		touch-action: none;
	}

	.crop-grid {
		position: absolute;
		inset: 0;
		pointer-events: none;
	}

	.crop-grid__v,
	.crop-grid__h {
		position: absolute;
		background-color: rgba(255, 255, 255, 0.24);
	}

	.crop-grid__v {
		top: 0;
		bottom: 0;
		width: 1px;
	}

	.crop-grid__v--1 {
		left: 33.333%;
	}

	.crop-grid__v--2 {
		left: 66.666%;
	}

	.crop-grid__h {
		left: 0;
		right: 0;
		height: 1px;
	}

	.crop-grid__h--1 {
		top: 33.333%;
	}

	.crop-grid__h--2 {
		top: 66.666%;
	}

	.handle {
		position: absolute;
		width: 28px;
		height: 28px;
		padding: 0;
		z-index: 3;
		touch-action: none;
	}

	.handle::after {
		content: '';
		position: absolute;
		width: 14px;
		height: 14px;
		border-color: var(--color-primary);
		border-style: solid;
		border-width: 0;
	}

	.handle--nw {
		top: -8px;
		left: -8px;
		cursor: nwse-resize;
	}
	.handle--nw::after {
		top: 6px;
		left: 6px;
		border-top-width: 3px;
		border-left-width: 3px;
	}

	.handle--ne {
		top: -8px;
		right: -8px;
		cursor: nesw-resize;
	}
	.handle--ne::after {
		top: 6px;
		right: 6px;
		border-top-width: 3px;
		border-right-width: 3px;
	}

	.handle--sw {
		bottom: -8px;
		left: -8px;
		cursor: nesw-resize;
	}
	.handle--sw::after {
		bottom: 6px;
		left: 6px;
		border-bottom-width: 3px;
		border-left-width: 3px;
	}

	.handle--se {
		bottom: -8px;
		right: -8px;
		cursor: nwse-resize;
	}
	.handle--se::after {
		bottom: 6px;
		right: 6px;
		border-bottom-width: 3px;
		border-right-width: 3px;
	}

	.handle-edge {
		position: absolute;
		z-index: 2;
		touch-action: none;
	}

	.handle-edge--n {
		top: -8px;
		left: 20px;
		right: 20px;
		height: 16px;
		cursor: ns-resize;
	}

	.handle-edge--s {
		bottom: -8px;
		left: 20px;
		right: 20px;
		height: 16px;
		cursor: ns-resize;
	}

	.handle-edge--w {
		left: -8px;
		top: 20px;
		bottom: 20px;
		width: 16px;
		cursor: ew-resize;
	}

	.handle-edge--e {
		right: -8px;
		top: 20px;
		bottom: 20px;
		width: 16px;
		cursor: ew-resize;
	}

	.controls-panel {
		display: flex;
		flex-direction: column;
		gap: 0.9rem;
	}

	.control-group {
		display: flex;
		flex-direction: column;
		gap: 0.4rem;
	}

	.control-group--grow {
		flex: 1;
		min-width: 180px;
	}

	.control-label {
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--text-muted);
	}

	.ratio-pills {
		display: flex;
		flex-wrap: wrap;
		gap: 0.35rem;
	}

	.ratio-pill {
		min-height: 34px;
		padding: 0 0.72rem;
		border-radius: var(--radius-pill);
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		font-size: var(--text-xs);
		font-weight: 500;
		color: var(--text-secondary);
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-strong);
			color: var(--text-primary);
		}
	}

	.ratio-pill--active {
		background-color: var(--color-primary);
		border-color: var(--color-primary);
		color: var(--color-primary-ink);
		font-weight: 600;

		&:hover {
			background-color: var(--color-primary);
			border-color: var(--color-primary);
			color: var(--color-primary-ink);
		}
	}

	.transform-row {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: 1rem;
	}

	.tool-buttons {
		display: flex;
		align-items: center;
		gap: 0.35rem;
	}

	.tool-btn {
		width: 38px;
		height: 38px;
		border-radius: var(--radius-sm);
		background-color: var(--bg-input);
		border: 1px solid var(--border-default);
		color: var(--text-secondary);
		display: inline-flex;
		align-items: center;
		justify-content: center;
		transition:
			background-color var(--duration-fast) var(--ease-out),
			border-color var(--duration-fast) var(--ease-out),
			color var(--duration-fast) var(--ease-out);

		&:hover {
			border-color: var(--border-strong);
			color: var(--text-primary);
		}
	}

	.tool-btn--active {
		background-color: var(--color-primary-soft);
		border-color: var(--color-primary);
		color: var(--color-primary);
	}

	.straighten-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 0.5rem;
	}

	.angle-readout {
		font-size: var(--text-xs);
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--color-primary);
	}

	.angle-slider {
		width: 100%;
		height: 38px;
		accent-color: var(--color-primary);
		cursor: pointer;
	}

	.footer-left,
	.footer-right {
		display: flex;
		align-items: center;
		gap: 0.5rem;
	}
</style>
