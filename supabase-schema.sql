-- 「いるところ」Supabase SQL Editorで実行
create extension if not exists pgcrypto;
create table if not exists public.designers (
  id uuid primary key references auth.users(id) on delete cascade,
  designer_name text not null check (char_length(designer_name) between 1 and 60),
  bio text not null default '',
  specialties text[] not null default '{}',
  gender text not null default '非表示' check (gender in ('男','女','非表示')),
  age_range text not null default '非表示' check (age_range in ('10代','20代','30代','40代','50代','60代以上','非表示')),
  avatar_path text,
  instagram_url text,
  x_url text,
  custom_link_label text,
  custom_link_url text,
  primary_contact_type text not null default 'instagram' check (primary_contact_type in ('instagram','x','email','custom')),
  primary_contact_value text not null default '',
  is_public boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.logo_works (
  id uuid primary key default gen_random_uuid(),
  designer_id uuid not null references public.designers(id) on delete cascade,
  image_path text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists logo_works_designer_sort_idx on public.logo_works(designer_id,sort_order);
alter table public.designers enable row level security;
alter table public.logo_works enable row level security;
drop policy if exists "Public can view published designers" on public.designers;
create policy "Public can view published designers" on public.designers for select using (is_public = true);
drop policy if exists "Owners can view own designer profile" on public.designers;
create policy "Owners can view own designer profile" on public.designers for select to authenticated using (auth.uid() = id);
drop policy if exists "Owners can insert own designer profile" on public.designers;
create policy "Owners can insert own designer profile" on public.designers for insert to authenticated with check (auth.uid() = id);
drop policy if exists "Owners can update own designer profile" on public.designers;
create policy "Owners can update own designer profile" on public.designers for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
drop policy if exists "Public can view works of published designers" on public.logo_works;
create policy "Public can view works of published designers" on public.logo_works for select using (exists(select 1 from public.designers d where d.id=designer_id and d.is_public=true));
drop policy if exists "Owners can view own works" on public.logo_works;
create policy "Owners can view own works" on public.logo_works for select to authenticated using (exists(select 1 from public.designers d where d.id=designer_id and d.id=auth.uid()));
drop policy if exists "Owners can add own works" on public.logo_works;
create policy "Owners can add own works" on public.logo_works for insert to authenticated with check (exists(select 1 from public.designers d where d.id=designer_id and d.id=auth.uid()));
drop policy if exists "Owners can delete own works" on public.logo_works;
create policy "Owners can delete own works" on public.logo_works for delete to authenticated using (exists(select 1 from public.designers d where d.id=designer_id and d.id=auth.uid()));
drop policy if exists "Owners can update own works" on public.logo_works;
create policy "Owners can update own works" on public.logo_works for update to authenticated using (exists(select 1 from public.designers d where d.id=designer_id and d.id=auth.uid())) with check (exists(select 1 from public.designers d where d.id=designer_id and d.id=auth.uid()));
-- Storage: dashboardで designer-assets というPublic bucketを作成する（画像は公開表示）。
-- bucket作成後、以下のStorageポリシーを設定。
drop policy if exists "Public can view designer assets" on storage.objects;
create policy "Public can view designer assets" on storage.objects for select using (bucket_id = 'designer-assets');
drop policy if exists "Owners can upload own designer assets" on storage.objects;
create policy "Owners can upload own designer assets" on storage.objects for insert to authenticated with check (bucket_id = 'designer-assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Owners can update own designer assets" on storage.objects;
create policy "Owners can update own designer assets" on storage.objects for update to authenticated using (bucket_id = 'designer-assets' and (storage.foldername(name))[1] = auth.uid()::text) with check (bucket_id = 'designer-assets' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists "Owners can delete own designer assets" on storage.objects;
create policy "Owners can delete own designer assets" on storage.objects for delete to authenticated using (bucket_id = 'designer-assets' and (storage.foldername(name))[1] = auth.uid()::text);
