import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Get user from auth header
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace('Bearer ', '').trim();
    
    if (!token) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData.user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Get user's organization and API keys
    const { data: membership } = await supabase
      .from('organization_members')
      .select('org_id, organizations(api_keys)')
      .eq('user_id', authData.user.id)
      .eq('is_active', true)
      .limit(1)
      .maybeSingle();

    const orgApiKeys = (membership?.organizations as any)?.api_keys as Record<string, string> | null;
    const RETELL_API_KEY = orgApiKeys?.retell_api_key;

    if (!RETELL_API_KEY) {
      return new Response(
        JSON.stringify({ 
          error: 'Retell API key not configured',
          message: 'Please configure your Retell API key in Settings → Integrations',
          agents: [] 
        }),
        { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json().catch(() => ({}));
    const { action, agent_id, updates, llm_id, llm_updates } = body;

    const retellFetch = async (url: string, options: RequestInit = {}) => {
      const response = await fetch(url, {
        ...options,
        headers: {
          'Authorization': `Bearer ${RETELL_API_KEY}`,
          'Content-Type': 'application/json',
          ...(options.headers || {}),
        },
      });
      const data = await response.json();
      if (!response.ok) {
        return { ok: false, status: response.status, data };
      }
      return { ok: true, status: response.status, data };
    };

    // UPDATE agent
    if (action === 'update' && agent_id) {
      const result = await retellFetch(`https://api.retellai.com/update-agent/${agent_id}`, {
        method: 'PATCH',
        body: JSON.stringify(updates || {}),
      });
      if (!result.ok) {
        return new Response(
          JSON.stringify({ error: 'Retell API error', details: result.data }),
          { status: result.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ success: true, agent: result.data }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // GET agent details
    if (action === 'get' && agent_id) {
      const result = await retellFetch(`https://api.retellai.com/get-agent/${agent_id}`, { method: 'GET' });
      if (!result.ok) {
        return new Response(
          JSON.stringify({ error: 'Retell API error', details: result.data }),
          { status: result.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ agent: result.data }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // GET LLM details
    if (action === 'get-llm' && llm_id) {
      const result = await retellFetch(`https://api.retellai.com/get-retell-llm/${llm_id}`, { method: 'GET' });
      if (!result.ok) {
        return new Response(
          JSON.stringify({ error: 'Retell API error', details: result.data }),
          { status: result.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ llm: result.data }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // UPDATE LLM (prompt, tools, etc.)
    if (action === 'update-llm' && llm_id) {
      const result = await retellFetch(`https://api.retellai.com/update-retell-llm/${llm_id}`, {
        method: 'PATCH',
        body: JSON.stringify(llm_updates || {}),
      });
      if (!result.ok) {
        return new Response(
          JSON.stringify({ error: 'Retell API error', details: result.data }),
          { status: result.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      return new Response(
        JSON.stringify({ success: true, llm: result.data }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // LIST agents (default)
    const result = await retellFetch('https://api.retellai.com/list-agents', { method: 'GET' });
    if (!result.ok) {
      return new Response(
        JSON.stringify({ error: 'Retell API error', details: result.data }),
        { status: result.status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ agents: result.data }),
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
