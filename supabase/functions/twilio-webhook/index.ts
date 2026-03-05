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
    // Twilio sends form-encoded data
    const formData = await req.formData();
    const callSid = formData.get('CallSid') as string;
    const callStatus = formData.get('CallStatus') as string;
    const duration = formData.get('CallDuration') as string;
    const from = formData.get('From') as string;
    const to = formData.get('To') as string;

    console.log(`Twilio webhook: CallSid=${callSid}, Status=${callStatus}, Duration=${duration}`);

    if (!callSid) {
      return new Response('Missing CallSid', { status: 400 });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Map Twilio status to our status
    const statusMap: Record<string, string> = {
      'queued': 'initiated',
      'initiated': 'initiated',
      'ringing': 'ringing',
      'in-progress': 'in-progress',
      'completed': 'completed',
      'busy': 'completed',
      'no-answer': 'completed',
      'canceled': 'completed',
      'failed': 'completed',
    };

    const mappedStatus = statusMap[callStatus] || callStatus;

    // Update active_calls
    if (['completed', 'busy', 'no-answer', 'canceled', 'failed'].includes(callStatus)) {
      // Remove from active calls
      await supabase
        .from('active_calls')
        .delete()
        .eq('retell_call_id', callSid);
    } else {
      // Update status
      await supabase
        .from('active_calls')
        .update({ status: mappedStatus })
        .eq('retell_call_id', callSid);
    }

    // Update calls table on completion
    if (['completed', 'busy', 'no-answer', 'canceled', 'failed'].includes(callStatus)) {
      const endReasonMap: Record<string, string> = {
        'completed': 'completed',
        'busy': 'busy',
        'no-answer': 'no-answer',
        'canceled': 'canceled',
        'failed': 'failed',
      };

      const updateData: Record<string, any> = {
        call_status: callStatus,
        end_reason: endReasonMap[callStatus] || callStatus,
        call_successful: callStatus === 'completed',
      };

      if (duration) {
        updateData.duration_seconds = parseInt(duration, 10);
      }

      await supabase
        .from('calls')
        .update(updateData)
        .eq('retell_call_id', callSid);
    }

    // Twilio expects 200 with empty TwiML or just OK
    return new Response('<Response></Response>', {
      headers: { 'Content-Type': 'text/xml' },
    });
  } catch (error) {
    console.error('Twilio webhook error:', error);
    return new Response('<Response></Response>', {
      headers: { 'Content-Type': 'text/xml' },
    });
  }
});
