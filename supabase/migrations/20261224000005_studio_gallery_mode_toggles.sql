-- ============================================================================
-- Padauk Studio — Studio & Gallery Mode Toggles
-- Migration: 20261224000005_studio_gallery_mode_toggles.sql (Idempotent)
-- ============================================================================

alter table public.studio_settings
	add column if not exists enable_studio boolean not null default true,
	add column if not exists enable_gallery boolean not null default true;
