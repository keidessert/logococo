-- v37: 権利侵害等の申告受付テーブル
-- Supabase SQL Editorで一度だけ実行してください。
create table if not exists public.rights_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_name text not null check (char_length(reporter_name) between 1 and 120),
  reporter_email text not null check (char_length(reporter_email) between 3 and 254),
  reporter_role text not null check (reporter_role in ('権利者本人','権利者の代理人','第三者からの情報提供')),
  rights_type text not null check (rights_type in ('著作権','商標権','肖像権・プライバシー','その他の権利・問題')),
  target_url text not null check (char_length(target_url) between 8 and 2000),
  original_url text check (original_url is null or char_length(original_url) <= 2000),
  details text not null check (char_length(details) between 1 and 10000),
  status text not null default '未確認' check (status in ('未確認','確認中','対応済み','対応不要')),
  created_at timestamptz not null default now()
);
alter table public.rights_reports enable row level security;
drop policy if exists "Anyone can submit rights reports" on public.rights_reports;
create policy "Anyone can submit rights reports"
  on public.rights_reports for insert to anon, authenticated
  with check (true);
revoke all on table public.rights_reports from anon, authenticated;
grant insert on table public.rights_reports to anon, authenticated;
-- 申告内容の閲覧・更新・削除権限は公開ロールに付与しません。運営者はSupabase Dashboardから確認してください。
