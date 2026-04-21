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
    
    console.log('REQUEST KEYS:', Object.keys(body).join(', '));
    
    // Retell sends parameters in body.args (not body.arguments!)
    let phone, leadId, updates, org_id;
    
    if (body.args) {
      ({ phone, leadId, updates, org_id } = body.args);
      console.log('EXTRACTED FROM: body.args');
    } else if (body.arguments) {
      ({ phone, leadId, updates, org_id } = body.arguments);
      console.log('EXTRACTED FROM: body.arguments');
    } else if (body.phone || body.leadId || body.updates) {
      ({ phone, leadId, updates, org_id } = body);
      console.log('EXTRACTED FROM: body (direct)');
    } else {
      console.log('ERROR: Could not find parameters in body.args, body.arguments, or body');
    }

    // Also check metadata for org_id (Retell passes it in call metadata)
    if (!org_id && body.metadata?.org_id) {
      org_id = body.metadata.org_id;
    }
    
    console.log('FINAL PARAMS:', JSON.stringify({ phone, leadId, updates, org_id }, null, 2));

    if (!phone && !leadId) {
      return new Response(
        JSON.stringify({ error: 'Either phone or leadId required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!updates || Object.keys(updates).length === 0) {
      return new Response(
        JSON.stringify({ error: 'Updates object required' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Normalize field names (camelCase -> snake_case)
    const normalizedUpdates: any = {};
    
    for (const [key, value] of Object.entries(updates)) {
      switch (key) {
        case 'firstName':
          normalizedUpdates.first_name = value;
          break;
        case 'lastName':
          normalizedUpdates.last_name = value;
          break;
        case 'childName':
          normalizedUpdates.child_name = value;
          break;
        case 'childAge':
          normalizedUpdates.child_age = value;
          break;
        case 'childGender':
          normalizedUpdates.child_gender = value;
          break;
        case 'timePreference':
          normalizedUpdates.time_preference = value;
          break;
        case 'followUp':
          normalizedUpdates.follow_up = value;
          break;
        case 'companyName':
          normalizedUpdates.company_name = value;
          break;
        default:
          // Already snake_case or standard fields
          normalizedUpdates[key] = value;
      }
    }

    // Always update the updated_at timestamp
    normalizedUpdates.updated_at = new Date().toISOString();

    let query = supabase.from('leads').update(normalizedUpdates);

    // Scope to org if provided (critical for multi-tenancy)
    if (org_id) {
      query = query.eq('org_id', org_id);
    }

    if (leadId) {
      query = query.eq('id', leadId);
    } else {
      const cleanPhone = phone.replace(/\D/g, '');
      query = query.or(`phone.eq.${phone},phone.eq.+${cleanPhone},phone.eq.${cleanPhone}`);
    }

    const { data, error } = await query.select().single();

    if (error) {
      if (error.code === 'PGRST116') {
        return new Response(
          JSON.stringify({ error: 'Lead not found' }),
          { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
        );
      }
      throw error;
    }

    console.log('Lead updated:', data.id);

    return new Response(
      JSON.stringify({ 
        success: true, 
        lead: data,
        message: 'Lead updated successfully'
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (error) {
    console.error('Error in update-lead:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
