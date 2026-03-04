import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const GOOGLE_CLIENT_ID = Deno.env.get('GOOGLE_CLIENT_ID')!;
const GOOGLE_CLIENT_SECRET = Deno.env.get('GOOGLE_CLIENT_SECRET')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

async function refreshAccessToken(refreshToken: string): Promise<{ access_token: string; expires_in: number }> {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: GOOGLE_CLIENT_ID,
      client_secret: GOOGLE_CLIENT_SECRET,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) throw new Error(`Token refresh failed: ${await res.text()}`);
  return res.json();
}

async function getValidToken(supabase: any, userId: string): Promise<string> {
  const { data: tokenRow, error } = await supabase
    .from('google_calendar_tokens')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (error || !tokenRow) throw new Error('Google Calendar not connected');

  const expiry = new Date(tokenRow.token_expiry);
  if (expiry > new Date(Date.now() + 60000)) {
    return tokenRow.access_token;
  }

  // Refresh
  const refreshed = await refreshAccessToken(tokenRow.refresh_token);
  const newExpiry = new Date(Date.now() + refreshed.expires_in * 1000);

  await supabase
    .from('google_calendar_tokens')
    .update({ access_token: refreshed.access_token, token_expiry: newExpiry.toISOString() })
    .eq('user_id', userId);

  return refreshed.access_token;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);
    const { action, ...params } = await req.json();

    // For actions needing auth, validate JWT
    let userId: string | null = null;
    const authHeader = req.headers.get('Authorization');
    if (authHeader?.startsWith('Bearer ')) {
      const token = authHeader.replace('Bearer ', '');
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data?.user) userId = data.user.id;
    }

    switch (action) {
      case 'get_auth_url': {
        if (!userId) return unauthorized();
        const redirectUri = params.redirect_uri;
        const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
        url.searchParams.set('client_id', GOOGLE_CLIENT_ID);
        url.searchParams.set('redirect_uri', redirectUri);
        url.searchParams.set('response_type', 'code');
        url.searchParams.set('scope', 'https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events');
        url.searchParams.set('access_type', 'offline');
        url.searchParams.set('prompt', 'consent');
        url.searchParams.set('state', userId);
        return json({ url: url.toString() });
      }

      case 'exchange_code': {
        if (!userId) return unauthorized();
        const { code, redirect_uri } = params;
        const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            code,
            client_id: GOOGLE_CLIENT_ID,
            client_secret: GOOGLE_CLIENT_SECRET,
            redirect_uri,
            grant_type: 'authorization_code',
          }),
        });
        if (!tokenRes.ok) {
          const errText = await tokenRes.text();
          throw new Error(`Token exchange failed: ${errText}`);
        }
        const tokens = await tokenRes.json();
        const expiry = new Date(Date.now() + tokens.expires_in * 1000);

        // Upsert tokens
        const { error: upsertErr } = await supabase
          .from('google_calendar_tokens')
          .upsert({
            user_id: userId,
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            token_expiry: expiry.toISOString(),
            calendar_id: 'primary',
          }, { onConflict: 'user_id' });

        if (upsertErr) throw upsertErr;
        return json({ success: true });
      }

      case 'disconnect': {
        if (!userId) return unauthorized();
        await supabase.from('google_calendar_tokens').delete().eq('user_id', userId);
        return json({ success: true });
      }

      case 'status': {
        if (!userId) return unauthorized();
        const { data } = await supabase
          .from('google_calendar_tokens')
          .select('calendar_id, created_at')
          .eq('user_id', userId)
          .single();
        return json({ connected: !!data, calendar_id: data?.calendar_id, connected_at: data?.created_at });
      }

      case 'create_event': {
        const { user_id: targetUserId, title, start_time, end_time, description } = params;
        const uid = targetUserId || userId;
        if (!uid) return unauthorized();

        const accessToken = await getValidToken(supabase, uid);
        const event = {
          summary: title,
          description: description || '',
          start: { dateTime: start_time, timeZone: 'UTC' },
          end: { dateTime: end_time || new Date(new Date(start_time).getTime() + 30 * 60000).toISOString(), timeZone: 'UTC' },
        };

        const res = await fetch('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(event),
        });
        if (!res.ok) throw new Error(`Google API error: ${await res.text()}`);
        const created = await res.json();
        return json({ success: true, google_event_id: created.id });
      }

      case 'list_busy': {
        const { user_id: targetUserId, time_min, time_max } = params;
        const uid = targetUserId || userId;
        if (!uid) throw new Error('user_id required');

        let accessToken: string;
        try {
          accessToken = await getValidToken(supabase, uid);
        } catch {
          // Not connected - return empty
          return json({ busy: [] });
        }

        const res = await fetch('https://www.googleapis.com/calendar/v3/freeBusy', {
          method: 'POST',
          headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            timeMin: time_min,
            timeMax: time_max,
            items: [{ id: 'primary' }],
          }),
        });
        if (!res.ok) return json({ busy: [] });
        const data = await res.json();
        const busy = data.calendars?.primary?.busy || [];
        return json({ busy });
      }

      default:
        return json({ error: 'Unknown action' }, 400);
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});

function json(data: any, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function unauthorized() {
  return json({ error: 'Unauthorized' }, 401);
}
