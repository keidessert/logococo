-- v12: 公式SNS・広報紹介の回答を「許可／不許可／未回答」の3状態で管理
-- Supabase SQL Editorで実行してください。既存の許可記録は回答済みとして引き継ぎます。
alter table public.designer_promo_consents
  add column if not exists responded_at timestamptz;

-- 既存の許可済みレコードは、許可日時を回答日時として補完。
update public.designer_promo_consents
set responded_at = coalesce(consented_at, updated_at, now())
where is_allowed = true and responded_at is null;

-- falseで回答日時がない既存レコードは、過去の未回答状態として維持します。
