import { studioConfig } from '$lib/config/studio.config';
import { isUntitledArtwork } from '$lib/utils/artwork';
import type { Artwork, Locale } from '$types/studio';

export function drawHallLabelCanvas(
	canvas: HTMLCanvasElement,
	artwork: Artwork,
	locale: Locale
) {
	const ctx = canvas.getContext('2d');
	if (!ctx) return;
	ctx.clearRect(0, 0, canvas.width, canvas.height);

	const pickText = (en?: string | null, my?: string | null) => {
		const e = en?.trim() ?? '';
		const m = my?.trim() ?? '';
		return locale === 'my' ? m || e : e || m;
	};

	const untitled = isUntitledArtwork(artwork);
	const title = untitled ? 'Untitled' : pickText(artwork.title_en, artwork.title_my);
	const medium = pickText(artwork.medium_en, artwork.medium_my);
	const metaParts = [medium, artwork.year ? String(artwork.year) : ''].filter(Boolean);
	const metaLine = metaParts.join(' · ') || studioConfig.name;

	const clipText = (text: string, maxW: number) => {
		if (ctx.measureText(text).width <= maxW) return text;
		let out = text;
		while (out.length > 3 && ctx.measureText(`${out}…`).width > maxW) {
			out = out.slice(0, -1);
		}
		return `${out.trimEnd()}…`;
	};

	const availability = artwork.availability ?? null;
	const isSold = availability === 'sold';

	ctx.textBaseline = 'alphabetic';
	ctx.fillStyle = untitled ? 'rgba(245, 245, 245, 0.62)' : '#F5F5F5';
	ctx.font = untitled
		? 'italic 500 50px "Space Grotesk", "Myanmar Sagar", "Noto Sans Myanmar", sans-serif'
		: '600 52px "Space Grotesk", "Myanmar Sagar", "Noto Sans Myanmar", sans-serif';
	const renderedTitle = clipText(title, isSold ? 540 : 580);
	ctx.fillText(renderedTitle, 24, 84);

	if (isSold) {
		const titleW = ctx.measureText(renderedTitle).width;
		const dotX = Math.min(608, 24 + titleW + 24);
		const dotY = 68;
		ctx.save();
		ctx.beginPath();
		ctx.arc(dotX, dotY, 13, 0, Math.PI * 2);
		ctx.fillStyle = 'rgba(239, 68, 68, 0.24)';
		ctx.fill();
		ctx.beginPath();
		ctx.arc(dotX, dotY, 8.5, 0, Math.PI * 2);
		ctx.fillStyle = '#EF4444';
		ctx.fill();
		ctx.restore();
	}

	ctx.fillStyle = 'rgba(250, 179, 4, 0.88)';
	ctx.font = '500 30px "Inter", "Myanmar Sagar", "Noto Sans Myanmar", sans-serif';
	ctx.fillText(clipText(metaLine, 580), 24, 144);

	if (artwork.dimensions) {
		ctx.fillStyle = 'rgba(245, 245, 245, 0.45)';
		ctx.font = '400 26px "Inter", "Myanmar Sagar", system-ui, sans-serif';
		ctx.fillText(clipText(artwork.dimensions, 580), 24, 192);
	}

	if (availability && !isSold) {
		const pillText =
			availability === 'available'
				? locale === 'my'
					? 'ဝယ်ယူနိုင်'
					: 'Available'
				: availability === 'not_for_sale'
					? 'Not For Sale'
					: locale === 'my'
						? 'ကြိုတင်မှာထား'
						: 'Reserved';

		ctx.save();
		ctx.font = '500 22px "Inter", "Myanmar Sagar", "Noto Sans Myanmar", sans-serif';
		const textW = ctx.measureText(pillText).width;
		const padX = 18;
		const pillW = textW + padX * 2;
		const pillH = 38;
		const pillX = 24;
		const pillY = artwork.dimensions ? 214 : 176;
		const r = pillH / 2;

		ctx.beginPath();
		ctx.moveTo(pillX + r, pillY);
		ctx.lineTo(pillX + pillW - r, pillY);
		ctx.arcTo(pillX + pillW, pillY, pillX + pillW, pillY + r, r);
		ctx.arcTo(pillX + pillW, pillY + pillH, pillX + pillW - r, pillY + pillH, r);
		ctx.lineTo(pillX + r, pillY + pillH);
		ctx.arcTo(pillX, pillY + pillH, pillX, pillY + r, r);
		ctx.arcTo(pillX, pillY, pillX + r, pillY, r);
		ctx.closePath();

		ctx.fillStyle =
			availability === 'available'
				? 'rgba(250, 179, 4, 0.14)'
				: 'rgba(255, 255, 255, 0.08)';
		ctx.fill();
		ctx.strokeStyle =
			availability === 'available'
				? 'rgba(250, 179, 4, 0.36)'
				: 'rgba(255, 255, 255, 0.2)';
		ctx.lineWidth = 1.5;
		ctx.stroke();

		ctx.fillStyle =
			availability === 'available'
				? 'rgba(253, 214, 110, 0.92)'
				: 'rgba(245, 245, 245, 0.68)';
		ctx.textBaseline = 'middle';
		ctx.fillText(pillText, pillX + padX, pillY + pillH / 2 + 1);
		ctx.restore();
	}
}
