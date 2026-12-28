-- いるところ v35：自分の作品画像の掲載順を更新する権限
-- Supabase SQL Editorで一度だけ実行してください。

drop policy if exists "Owners can update own works" on public.logo_works;
create policy "Owners can update own works"
on public.logo_works
for update
to authenticated
using (exists (
  select 1 from public.designers d
  where d.id = logo_works.designer_id
    and d.id = auth.uid()
))
with check (exists (
  select 1 from public.designers d
  where d.id = logo_works.designer_id
    and d.id = auth.uid()
));
