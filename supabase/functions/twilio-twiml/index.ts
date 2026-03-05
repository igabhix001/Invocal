import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

// Simple TwiML response that greets the caller.
// In production, you'd connect this to an AI agent via <Stream> or <Connect>.
serve(async (req) => {
  // TwiML that says a greeting and then records/connects
  const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Matthew">Hello! You've reached our AI-powered assistant. Please hold while we connect you.</Say>
  <Pause length="60"/>
</Response>`;

  return new Response(twiml, {
    headers: { 'Content-Type': 'text/xml' },
  });
});
