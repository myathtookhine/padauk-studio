-- ============================================================================
-- Padauk Studio — Prevent Deleting Categories Linked to Artworks
-- Migration: 20261223000003_protect_used_categories.sql (Idempotent)
-- ============================================================================

create or replace function public.prevent_deleting_used_category()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
	if exists (
		select 1
		from public.artworks
		where category_id = old.id
			or old.id = any(category_ids)
	) then
		raise exception 'Cannot delete category "%" because artworks are still linked to it.', old.name_en
			using errcode = '23503';
	end if;
	return old;
end;
$$;

drop trigger if exists trg_categories_prevent_delete_when_used on public.categories;
create trigger trg_categories_prevent_delete_when_used
	before delete on public.categories
	for each row
	execute function public.prevent_deleting_used_category();
