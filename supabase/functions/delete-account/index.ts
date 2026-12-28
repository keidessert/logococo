import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const authHeader = req.headers.get('Authorization');
  if (!authHeader?.startsWith('Bearer ')) return json({ error: 'ログイン状態を確認できません。再ログインしてください。' }, 401);

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!serviceRoleKey) return json({ error: 'サーバー側の削除設定がありません。管理者に連絡してください。' }, 500);

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: { user }, error: userError } = await userClient.auth.getUser();
  if (userError || !user) return json({ error: 'ログインを確認できません。再ログインしてください。' }, 401);

  const admin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Auth user deletion cascades to designers and logo_works through the schema's FK constraints.
  const { error: deleteError } = await admin.auth.admin.deleteUser(user.id);
  if (deleteError) return json({ error: 'アカウントを削除できませんでした。データは変更されていません。', detail: deleteError.message }, 500);

  // Remove all objects under this user's UUID folder, including any orphaned uploads.
  const cleanupWarning = !(await removeUserFiles(admin, user.id));
  return json({ success: true, cleanupWarning });

  function json(body: unknown, status = 200) {
    return new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

async function removeUserFiles(admin: ReturnType<typeof createClient>, userId: string): Promise<boolean> {
  const bucket = admin.storage.from('designer-assets');
  const paths: string[] = [];

  async function walk(prefix: string): Promise<boolean> {
    let offset = 0;
    while (true) {
      const { data, error } = await bucket.list(prefix, { limit: 100, offset });
      if (error) return false;
      if (!data?.length) break;
      for (const item of data) {
        const path = `${prefix}/${item.name}`;
        if (item.id === null) {
          if (!(await walk(path))) return false;
        } else {
          paths.push(path);
        }
      }
      if (data.length < 100) break;
      offset += data.length;
    }
    return true;
  }

  if (!(await walk(userId))) return false;
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await bucket.remove(paths.slice(i, i + 100));
    if (error) return false;
  }
  return true;
}
