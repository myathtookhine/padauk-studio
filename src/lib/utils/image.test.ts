import { describe, expect, it, vi } from 'vitest';

vi.mock('$lib/supabase', () => ({
	getSupabase: vi.fn(() => null)
}));

import { isVideoUrl } from './image';

describe('isVideoUrl', () => {
	it('matches mp4 and webm URLs including query strings and uppercase', () => {
		expect(isVideoUrl('https://cdn.example.com/lab/demo.mp4')).toBe(true);
		expect(isVideoUrl('https://cdn.example.com/lab/loop.webm?t=123')).toBe(true);
		expect(isVideoUrl('https://cdn.example.com/lab/CLIP.MP4')).toBe(true);
	});

	it('rejects images and non-video URLs', () => {
		expect(isVideoUrl('https://cdn.example.com/art/painting.webp')).toBe(false);
		expect(isVideoUrl('https://cdn.example.com/lab/anim.gif')).toBe(false);
		expect(isVideoUrl('https://cdn.example.com/lab/mp4-preview.png')).toBe(false);
		expect(isVideoUrl('')).toBe(false);
	});
});
