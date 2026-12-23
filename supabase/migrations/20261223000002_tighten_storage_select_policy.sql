-- ============================================================================
-- Padauk Studio — Tighten Storage SELECT Policy (Owner-Only Listing)
-- Migration: 20261223000002_tighten_storage_select_policy.sql (Idempotent)
-- ============================================================================
-- `studio-media` is a public bucket, so public image URLs work without a broad
-- SELECT policy on storage.objects. Restricting SELECT to the studio owner
-- prevents anonymous clients from listing all files (such as draft uploads)
-- while preserving owner delete/manage operations.

drop policy if exists "Public can view studio media" on storage.objects;
drop policy if exists "Owner can view studio media" on storage.objects;

create policy "Owner can view studio media"
	on storage.objects
	for select
	to authenticated
	using (bucket_id = 'studio-media' and public.is_studio_owner());
