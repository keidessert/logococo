-- 公式SNS・広報での紹介許諾と運営者閲覧権限
-- Supabase SQL Editorで1回実行してください。
create table if not exists public.designer_promo_consents (
  designer_id uuid primary key references public.designers(id) on delete cascade,
  is_allowed boolean not null default false,
  consented_at timestamptz,
  withdrawn_at timestamptz,
  consent_version text not null default '2026-12-08-v1',
  updated_at timestamptz not null default now(),
  constraint consent_timestamp_check check (
    (is_allowed = false) or (consented_at is not null)
  )
);

alter table public.designer_promo_consents enable row level security;

-- 本人は自分の許諾状態だけを確認・登録・変更できる。
drop policy if exists "Designers can view own promo consent" on public.designer_promo_consents;
create policy "Designers can view own promo consent"
on public.designer_promo_consents for select to authenticated
using (auth.uid() = designer_id);

drop policy if exists "Designers can insert own promo consent" on public.designer_promo_consents;
create policy "Designers can insert own promo consent"
on public.designer_promo_consents for insert to authenticated
with check (auth.uid() = designer_id);

drop policy if exists "Designers can update own promo consent" on public.designer_promo_consents;
create policy "Designers can update own promo consent"
on public.designer_promo_consents for update to authenticated
using (auth.uid() = designer_id)
with check (auth.uid() = designer_id);

-- 運営者アカウントのみ、全員分の許諾状況を閲覧できる。
drop policy if exists "Service admin can view all promo consents" on public.designer_promo_consents;
create policy "Service admin can view all promo consents"
on public.designer_promo_consents for select to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'dolphin15ks@gmail.com');

-- 運営者は未公開を含む登録者一覧を確認できる（許諾管理画面用）。
drop policy if exists "Service admin can view all designers" on public.designers;
create policy "Service admin can view all designers"
on public.designers for select to authenticated
using (lower(coalesce(auth.jwt() ->> 'email', '')) = 'dolphin15ks@gmail.com');
grant select, insert, update
on table public.designer_promo_consents
to authenticated;