import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

async function getDefaultUserId(supabase: any) {
  // Try to find admin user
  const { data } = await supabase
    .from('user_roles')
    .select('user_id')
    .eq('role', 'admin')
    .limit(1)
    .maybeSingle();
  
  return data?.user_id || null;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const leadData = await req.json();

    // Validate required fields
    if (!leadData.phone) {
      return new Response(
        JSON.stringify({ error: 'Phone number required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const targetUserId = leadData.userId || leadData.user_id || await getDefaultUserId(supabase);

    // Resolve sub_account_id & agency_id cleanly for tenant isolation
    let resolvedSubAccountId = leadData.sub_account_id || leadData.subAccountId || null;
    let resolvedAgencyId = leadData.agency_id || leadData.agencyId || null;

    if (!resolvedSubAccountId && targetUserId) {
      const { data: membership } = await supabase
        .from('sub_account_members')
        .select('sub_account_id, sub_accounts!inner(agency_id)')
        .eq('user_id', targetUserId)
        .limit(1)
        .maybeSingle();
      if (membership?.sub_account_id) {
        resolvedSubAccountId = membership.sub_account_id;
        resolvedAgencyId = (membership.sub_accounts as { agency_id?: string } | null)?.agency_id || resolvedAgencyId;
      }
    }

    // Check if lead already exists within this tenant scope
    const cleanPhone = leadData.phone.replace(/\D/g, '');
    let existingQuery = supabase
      .from('leads')
      .select('id')
      .or(`phone.eq.${leadData.phone},phone.eq.+${cleanPhone},phone.eq.${cleanPhone}`)
      .limit(1);
    if (resolvedSubAccountId) {
      existingQuery = existingQuery.eq('sub_account_id', resolvedSubAccountId);
    } else if (targetUserId) {
      existingQuery = existingQuery.eq('user_id', targetUserId);
    }
    const { data: existing } = await existingQuery.maybeSingle();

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

    // Create new lead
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
        user_id: targetUserId,
        ...(resolvedSubAccountId ? { sub_account_id: resolvedSubAccountId } : {}),
        ...(resolvedAgencyId ? { agency_id: resolvedAgencyId } : {}),
      })
      .select()
      .single();

    if (error) throw error;

    console.log('Lead created:', newLead.id);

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
