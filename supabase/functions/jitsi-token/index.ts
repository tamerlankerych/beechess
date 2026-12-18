import { createClient } from 'npm:@supabase/supabase-js@2';
import { SignJWT } from 'npm:jose@5.9.6';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const APP_ID = 'beechess_app';

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authorization = request.headers.get('Authorization');
    if (!authorization) throw new Error('Пользователь не авторизован');

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      { global: { headers: { Authorization: authorization } } }
    );

    const { data: authData, error: authError } = await supabase.auth.getUser();
    if (authError || !authData.user) throw new Error('Недействительная сессия');

    const user = authData.user;
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('role, name')
      .eq('id', user.id)
      .single();

    if (profileError || !profile) throw new Error('Профиль пользователя не найден');

    const { roomName } = await request.json();
    if (typeof roomName !== 'string' || roomName.length < 5) {
      throw new Error('Некорректная комната');
    }

    const role = String(profile.role || '').trim().toLowerCase();
    const allowedRoles = ['teacher', 'student', 'admin', 'crm_admin'];
    if (!allowedRoles.includes(role)) {
      throw new Error('Нет доступа к видеозвонку');
    }

    const isModerator = role === 'teacher' || role === 'admin';

    const secretString = Deno.env.get('JITSI_APP_SECRET');
    if (!secretString) throw new Error('Не задан JITSI_APP_SECRET');

    const secretKey = new TextEncoder().encode(secretString);
    const now = Math.floor(Date.now() / 1000);

    const jwt = await new SignJWT({
      aud: 'jitsi',
      iss: APP_ID,
      sub: 'meet.beechessacademy.com',
      room: '*',
      moderator: isModerator,
      context: {
        user: {
          id: user.id,
          name: profile.name || user.email || 'Участник',
          email: user.email || '',
          moderator: isModerator,
        },
        features: {
          moderator: isModerator,
        },
      },
    })
      .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
      .setNotBefore(now - 10)
      .setExpirationTime(now + 2 * 60 * 60)
      .sign(secretKey);

    return new Response(
      JSON.stringify({ jwt, appId: APP_ID, roomName, isModerator }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('jitsi-token error:', error);
    return new Response(
      JSON.stringify({ error: error instanceof Error ? error.message : 'Неизвестная ошибка' }),
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});