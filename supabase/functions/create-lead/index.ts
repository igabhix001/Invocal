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

    // Authenticate caller — either via JWT or require org_id for webhook/external callers
    const authHeader = req.headers.get('authorization');
    let userId: string | null = null;
    let orgId: string | null = null;

    if (authHeader) {
      const token = authHeader.replace('Bearer ', '');
      const { data: { user } } = await supabase.auth.getUser(token);
      userId = user?.id || null;

      if (userId) {
        // Resolve org from user's membership
        const { data: membership } = await supabase
          .from('organization_members')
          .select('org_id')
          .eq('user_id', userId)
          .eq('is_active', true)
          .order('joined_at', { ascending: true })
          .limit(1)
          .maybeSingle();
        orgId = membership?.org_id || null;
      }
    }

    const leadData = await req.json();

    // Allow org_id from request body (for webhook callers like org-retell-webhook)
    if (!orgId && leadData.org_id) {
      // Verify the org exists
      const { data: orgCheck } = await supabase
        .from('organizations')
        .select('id')
        .eq('id', leadData.org_id)
        .maybeSingle();
      if (orgCheck) {
        orgId = leadData.org_id;
      }
    }

    // org_id is now mandatory
    if (!orgId) {
      return new Response(
        JSON.stringify({ error: 'org_id is required. Provide it in the request body or authenticate with a valid token.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // If no authenticated user, resolve the org owner as the user_id
    if (!userId) {
      const { data: owner } = await supabase
        .from('organization_members')
        .select('user_id')
        .eq('org_id', orgId)
        .eq('role', 'owner')
        .eq('is_active', true)
        .limit(1)
        .maybeSingle();
      userId = owner?.user_id || leadData.user_id || null;
    }

    // Validate required fields
    if (!leadData.phone) {
      return new Response(
        JSON.stringify({ error: 'Phone number required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Check if lead already exists within this org
    const cleanPhone = leadData.phone.replace(/\D/g, '');
    const { data: existing } = await supabase
      .from('leads')
      .select('id')
      .eq('org_id', orgId)
      .or(`phone.eq.${leadData.phone},phone.eq.+${cleanPhone},phone.eq.${cleanPhone}`)
      .limit(1)
      .maybeSingle();

    if (existing) {
      return new Response(
        JSON.stringify({ 
          error: 'Lead already exists', 
          leadId: existing.id,
          message: 'Use updateLead to modify existing lead'
        }),
        { status: 409, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Create new lead — always scoped to org
    const { data: newLead, error } = await supabase
      .from('leads')
      .insert({
        first_name: leadData.firstName || leadData.first_name || 'New',
        last_name: leadData.lastName || leadData.last_name || '',
        phone: leadData.phone,
        email: leadData.email || null,
        city: leadData.city || null,
        state: leadData.state || null,
        address: leadData.address || null,
        child_name: leadData.childName || leadData.child_name || null,
        child_age: leadData.childAge || leadData.child_age || null,
        child_gender: leadData.childGender || leadData.child_gender || null,
        reason: leadData.reason || null,
        source: leadData.source || 'inbound_call',
        status: leadData.status || 'New',
        note: leadData.note || null,
        consent: leadData.consent !== undefined ? leadData.consent : true,
        user_id: userId,
        org_id: orgId,
      })
      .select()
      .single();

    if (error) throw error;

    console.log(`Lead created: ${newLead.id} for org ${orgId}`);

    return new Response(
      JSON.stringify({ 
        success: true, 
        lead: newLead,
        message: 'Lead created successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in create-lead:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
