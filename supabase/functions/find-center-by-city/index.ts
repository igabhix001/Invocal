import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    const body = await req.json();
    
    // Handle both direct params and Retell's nested structure
    const params = body.arguments || body;
    const { city } = params;
    
    console.log('Received find-center-by-city request:', JSON.stringify(params, null, 2));

    if (!city) {
      return new Response(JSON.stringify({ error: 'city is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Fetch centers from app_settings (supports both 'call_centers' and 'thinkright_centers')
    const { data: centerRows } = await supabase
      .from('app_settings')
      .select('key, value')
      .in('key', ['call_centers', 'thinkright_centers']);

    const centersData = centerRows?.find((r) => r.key === 'call_centers')
      || centerRows?.find((r) => r.key === 'thinkright_centers')
      || null;

    if (!centersData?.value) {
      return new Response(JSON.stringify({ error: 'No centers configured in CRM' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const centers = JSON.parse(centersData.value);
    const normalizedCity = city.toLowerCase().trim();

    // City mapping for common variations
    const cityMappings: Record<string, string[]> = {
      'delhi': ['delhi', 'new delhi', 'delhi ncr', 'ncr'],
      'gurgaon': ['gurgaon', 'gurugram', 'delhi ncr', 'ncr'],
      'noida': ['noida', 'greater noida', 'delhi ncr', 'ncr'],
      'mumbai': ['mumbai', 'bombay', 'andheri', 'bandra', 'powai'],
      'jaipur': ['jaipur', 'rajasthan'],
      'bangalore': ['bangalore', 'bengaluru', 'bengaluru'],
      'pune': ['pune', 'maharashtra'],
    };

    // Find exact match first
    let matchedCenter = centers.find((c: any) => 
      c.city.toLowerCase() === normalizedCity
    );

    // If no exact match, try fuzzy matching using city mappings
    if (!matchedCenter) {
      for (const [baseCity, variations] of Object.entries(cityMappings)) {
        if (variations.some(v => normalizedCity.includes(v) || v.includes(normalizedCity))) {
          matchedCenter = centers.find((c: any) => 
            variations.some(v => c.city.toLowerCase().includes(v))
          );
          if (matchedCenter) break;
        }
      }
    }

    // Fallback to default center
    if (!matchedCenter) {
      const { data: defaultCenterData } = await supabase
        .from('app_settings')
        .select('value')
        .eq('key', 'default_center_id')
        .maybeSingle();

      if (defaultCenterData?.value) {
        matchedCenter = centers.find((c: any) => c.id === defaultCenterData.value);
      }

      // Final fallback to first center
      if (!matchedCenter && centers.length > 0) {
        matchedCenter = centers[0];
      }
    }

    if (!matchedCenter) {
      return new Response(JSON.stringify({ error: 'No matching center found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      center: {
        id: matchedCenter.id,
        name: matchedCenter.name,
        city: matchedCenter.city,
        address: matchedCenter.address,
        phone: matchedCenter.phone,
        email: matchedCenter.email,
      },
    }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
