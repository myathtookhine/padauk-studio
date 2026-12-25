-- Allow toggling the Lab section on/off from Studio Settings
alter table public.studio_settings
add column if not exists enable_lab boolean not null default true;
