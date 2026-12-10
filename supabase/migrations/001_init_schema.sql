-- ============================================================================
-- Explorer List With Ebyy — Skema Database & Storage Tahap 1
-- Jalankan SQL ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

-- 1. Tabel Destinasi Kalsel (places)
create table if not exists public.places (
  id uuid primary key default gen_random_uuid(),
  google_place_id text unique,
  name text not null,
  regency text not null,
  category text not null check (category in ('Cafe', 'Alam', 'Kuliner', 'Wisata Air', 'Hidden Gem')),
  status text not null default 'wishlist' check (status in ('wishlist', 'visited')),
  address text,
  lat double precision not null,
  lng double precision not null,
  auto_photos jsonb not null default '[]'::jsonb,
  wishlist_note text,
  created_by text not null default 'Wili',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 2. Tabel Kenangan / Jurnal Kunjungan (memories)
create table if not exists public.memories (
  id uuid primary key default gen_random_uuid(),
  place_id uuid not null references public.places(id) on delete cascade,
  visited_at date not null,
  rating_wili smallint check (rating_wili between 1 and 5),
  rating_ebyy smallint check (rating_ebyy between 1 and 5),
  journal_note text,
  couple_photos jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

-- 3. Trigger otomatis perbarui updated_at
create or replace function public.handle_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists set_places_updated_at on public.places;
create trigger set_places_updated_at
  before update on public.places
  for each row
  execute function public.handle_updated_at();

-- 4. Aktifkan Row Level Security (RLS)
alter table public.places enable row level security;
alter table public.memories enable row level security;

drop policy if exists "Izinkan baca places" on public.places;
create policy "Izinkan baca places"
  on public.places for select
  using (true);

drop policy if exists "Izinkan baca memories" on public.memories;
create policy "Izinkan baca memories"
  on public.memories for select
  using (true);

-- 5. Aktifkan Supabase Realtime agar perubahan langsung sinkron di HP berdua
alter publication supabase_realtime add table public.places;
alter publication supabase_realtime add table public.memories;

-- 6. Buat Storage Buckets untuk cache foto tempat & foto kenangan
insert into storage.buckets (id, name, public)
values ('place-photos', 'place-photos', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('memory-photos', 'memory-photos', true)
on conflict (id) do nothing;

-- Izinkan akses baca publik pada foto yang sudah di-cache di Storage
drop policy if exists "Publik baca place-photos" on storage.objects;
create policy "Publik baca place-photos"
  on storage.objects for select
  using (bucket_id in ('place-photos', 'memory-photos'));
