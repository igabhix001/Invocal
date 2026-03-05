

## Plan: Twilio Inbound Call Routing to ElevenLabs AI

### What We're Building
When someone calls your Twilio phone number, Twilio will route the call to the ElevenLabs AI agent via the existing media stream bridge. The system will also create an `active_calls` record so the softphone shows the inbound call ringing, and create a `calls` record for history.

### Changes

**1. New Edge Function: `supabase/functions/twilio-inbound/index.ts`**
- Twilio sends an HTTP POST when a call comes in to your number
- This function returns TwiML that connects the caller to the `twilio-media-stream` WebSocket bridge (same one used for outbound)
- Before returning TwiML, it looks up the caller's phone number against `leads` to find a matching lead
- If no lead found, auto-creates one (same logic as `retell-inbound-webhook`)
- Inserts an `active_calls` record with `direction: 'inbound'` and `status: 'ringing'` so the softphone sees it
- Inserts a `calls` record for call history
- Uses service role key (no JWT needed — Twilio calls this endpoint directly)

**2. Update `supabase/functions/twilio-webhook/index.ts`**
- Already handles status callbacks for outbound calls
- Extend it to also handle inbound call completion (update `calls` record, remove `active_calls`)
- The `CallSid` from inbound calls will be stored in `retell_call_id` field (reusing existing column)

**3. Update `supabase/config.toml`**
- Register `twilio-inbound` with `verify_jwt = false`

**4. Update `src/components/retell/ConfigTab.tsx`**
- Display the Twilio inbound webhook URL so the user can paste it into their Twilio phone number's "A Call Comes In" webhook setting
- Format: `https://<project>.supabase.co/functions/v1/twilio-inbound`

### How to Configure
After deployment, copy the displayed webhook URL and paste it into Twilio Console → Phone Numbers → your number → "A Call Comes In" → Webhook → HTTP POST.

### Call Flow
```text
Caller dials your Twilio number
  → Twilio POSTs to twilio-inbound
  → Function creates active_call + call record
  → Returns TwiML <Connect><Stream> to media bridge
  → Media bridge pipes audio to ElevenLabs AI
  → Twilio status callbacks update call records on completion
```

