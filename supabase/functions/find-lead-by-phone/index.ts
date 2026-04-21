import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const body = await req.json();
    
    // Support Retell args format
    let phone, org_id;
    if (body.args) {
      ({ phone, org_id } = body.args);
    } else if (body.arguments) {
      ({ phone, org_id } = body.arguments);
    } else {
      ({ phone, org_id } = body);
    }
    // Also check metadata for org_id
    if (!org_id && body.metadata?.org_id) org_id = body.metadata.org_id;

    if (!phone) {
      return new Response(
        JSON.stringify({ error: 'Phone number required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize phone number
    const cleanPhone = phone.replace(/\D/g, '');

    // Search for lead by phone number — scoped to org if provided
    let query = supabase
      .from('leads')
      .select('*')
      .or(`phone.eq.${phone},phone.eq.+${cleanPhone},phone.eq.${cleanPhone}`)
      .limit(1);

    if (org_id) {
      query = query.eq('org_id', org_id);
    }

    const { data: lead, error } = await query.maybeSingle();

    if (error && error.code !== 'PGRST116') {
      throw error;
    }

    console.log(`Lead lookup for ${phone} (org: ${org_id || 'any'}):`, lead ? 'Found' : 'Not found');

    return new Response(
      JSON.stringify({ 
        found: !!lead, 
        lead: lead || null 
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in find-lead-by-phone:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
