import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const RETELL_API_KEY = Deno.env.get('RETELL_API_KEY');
    if (!RETELL_API_KEY) {
      return new Response(
        JSON.stringify({ error: 'RETELL_API_KEY not configured' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { action, agent_id, updates } = body;

    // UPDATE agent
    if (action === 'update' && agent_id) {
      const response = await fetch(`https://api.retellai.com/update-agent/${agent_id}`, {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${RETELL_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates || {}),
      });
      const data = await response.json();
      if (!response.ok) {
        return new Response(
          JSON.stringify({ error: 'Retell API error', details: data }),
          { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ success: true, agent: data }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // GET agent details
    if (action === 'get' && agent_id) {
      const response = await fetch(`https://api.retellai.com/get-agent/${agent_id}`, {
        method: 'GET',
        headers: { 'Authorization': `Bearer ${RETELL_API_KEY}` },
      });
      const data = await response.json();
      if (!response.ok) {
        return new Response(
          JSON.stringify({ error: 'Retell API error', details: data }),
          { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ agent: data }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // LIST agents (default)
    const response = await fetch('https://api.retellai.com/list-agents', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${RETELL_API_KEY}` },
    });
    const data = await response.json();
    if (!response.ok) {
      return new Response(
        JSON.stringify({ error: 'Retell API error', details: data }),
        { status: response.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ agents: data }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(
      JSON.stringify({ error: message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
