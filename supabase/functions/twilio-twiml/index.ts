import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

/**
 * TwiML endpoint for Twilio calls.
 * Returns TwiML that connects the call to our media stream WebSocket bridge,
 * which pipes audio to/from ElevenLabs Conversational AI.
 */
serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  
  // Convert HTTPS URL to WSS for WebSocket connection
  const wsUrl = supabaseUrl.replace('https://', 'wss://') + '/functions/v1/twilio-media-stream';

  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Connect>
    <Stream url="${wsUrl}" />
  </Connect>
</Response>`;

  return new Response(twiml, {
    headers: { ...corsHeaders, 'Content-Type': 'text/xml' },
  });
});
