-- ============================================================================
-- Padauk Studio — Harden Public Analytics Against Referrer Spam
-- Migration: 20261224000002_harden_analytics_referrers.sql (Idempotent)
-- ============================================================================
-- `record_page_view` is callable by anonymous visitors. Previously any string
-- (up to 80 chars) was accepted as a referrer, and every distinct value created
-- a new row — allowing a script to flood `analytics_referrers_daily`.
--
-- This migration:
--   1. Accepts only 'Direct' or a valid lowercase hostname as a referrer;
--      anything else is bucketed into 'Other'.
--   2. Caps distinct referrer rows per day (new hosts beyond the cap -> 'Other').
--   3. Ignores calls with a NULL page type (previously still counted a view).
--   4. Adds a NOT VALID check constraint as a second line of defense for new rows.
-- ============================================================================

create or replace function public.normalize_analytics_referrer(p_referrer text)
returns text
language sql
immutable
set search_path = public
as $$
	select case
		when p_referrer is null or btrim(p_referrer) = '' or btrim(p_referrer) = 'Direct' then 'Direct'
		when length(btrim(p_referrer)) <= 80
			and lower(btrim(p_referrer)) ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
			then lower(btrim(p_referrer))
		else 'Other'
	end;
$$;

create or replace function public.record_page_view(
	p_page_type text,
	p_is_new_session boolean default false,
	p_locale text default 'en',
	p_device text default 'desktop',
	p_referrer text default 'Direct'
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
	-- Max distinct referrer rows stored per day (excluding Direct / Other).
	c_max_referrers_per_day constant integer := 100;
	v_day date := (now() at time zone 'utc')::date;
	v_locale text := case when p_locale = 'my' then 'my' else 'en' end;
	v_device text := case when p_device = 'mobile' then 'mobile' else 'desktop' end;
	v_ref text := public.normalize_analytics_referrer(p_referrer);
begin
	if p_page_type is null or p_page_type not in ('gallery', 'artwork', 'lab', 'about') then
		return;
	end if;

	insert into public.analytics_daily (
		day,
		page_views,
		sessions,
		gallery_views,
		artwork_views,
		lab_views,
		about_views,
		lang_en,
		lang_my,
		device_mobile,
		device_desktop
	)
	values (
		v_day,
		1,
		case when p_is_new_session then 1 else 0 end,
		case when p_page_type = 'gallery' then 1 else 0 end,
		case when p_page_type = 'artwork' then 1 else 0 end,
		case when p_page_type = 'lab' then 1 else 0 end,
		case when p_page_type = 'about' then 1 else 0 end,
		case when p_is_new_session and v_locale = 'en' then 1 else 0 end,
		case when p_is_new_session and v_locale = 'my' then 1 else 0 end,
		case when p_is_new_session and v_device = 'mobile' then 1 else 0 end,
		case when p_is_new_session and v_device = 'desktop' then 1 else 0 end
	)
	on conflict (day) do update set
		page_views = public.analytics_daily.page_views + 1,
		sessions = public.analytics_daily.sessions + excluded.sessions,
		gallery_views = public.analytics_daily.gallery_views + excluded.gallery_views,
		artwork_views = public.analytics_daily.artwork_views + excluded.artwork_views,
		lab_views = public.analytics_daily.lab_views + excluded.lab_views,
		about_views = public.analytics_daily.about_views + excluded.about_views,
		lang_en = public.analytics_daily.lang_en + excluded.lang_en,
		lang_my = public.analytics_daily.lang_my + excluded.lang_my,
		device_mobile = public.analytics_daily.device_mobile + excluded.device_mobile,
		device_desktop = public.analytics_daily.device_desktop + excluded.device_desktop;

	if p_is_new_session then
		-- New (not-yet-seen-today) hostnames beyond the daily cap are bucketed into 'Other'
		if v_ref not in ('Direct', 'Other')
			and not exists (
				select 1 from public.analytics_referrers_daily
				where day = v_day and referrer = v_ref
			)
			and (
				select count(*) from public.analytics_referrers_daily
				where day = v_day and referrer not in ('Direct', 'Other')
			) >= c_max_referrers_per_day
		then
			v_ref := 'Other';
		end if;

		insert into public.analytics_referrers_daily (day, referrer, visits)
		values (v_day, v_ref, 1)
		on conflict (day, referrer) do update set
			visits = public.analytics_referrers_daily.visits + 1;
	end if;
end;
$$;

revoke all on function public.normalize_analytics_referrer(text) from public;

revoke all on function public.record_page_view(text, boolean, text, text, text) from public;
grant execute on function public.record_page_view(text, boolean, text, text, text) to anon, authenticated;

-- Second line of defense: reject malformed referrers on new writes.
-- NOT VALID so any pre-existing legacy rows don't block the migration.
alter table public.analytics_referrers_daily
	drop constraint if exists analytics_referrers_daily_referrer_format;
alter table public.analytics_referrers_daily
	add constraint analytics_referrers_daily_referrer_format
	check (
		referrer in ('Direct', 'Other')
		or (
			length(referrer) <= 80
			and referrer ~ '^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?(\.[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?)+$'
		)
	) not valid;
