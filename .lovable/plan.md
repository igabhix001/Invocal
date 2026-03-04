

## Remaining Call Center Features

### Already Built (may need webhook configuration)
The webhook, call queue, dispositions, active calls monitor, and recording playback all exist in code. The webhook shows zero logs because **Retell AI hasn't been configured** to send events to your endpoint. You need to set this URL in your Retell dashboard:
`https://dzwznmwkavffqfsijjue.supabase.co/functions/v1/retell-webhook`

Once configured, transcripts, recordings, and durations will auto-populate.

### Features to Build

#### 1. Voicemail Detection (AMD)
- Update `retell-webhook` to detect AMD from Retell's payload (`callData.answering_machine_detected` or `disconnection_reason === 'voicemail_reached'`)
- Auto-set disposition to `voicemail` and optionally log a voicemail drop
- Update `retell-call` edge function to pass `enable_voicemail_detection: true` in the Retell API call

#### 2. Call Transfer / Warm Handoff
- Create `supabase/functions/retell-transfer/index.ts` that calls Retell's transfer API (`POST /v2/transfer-call`) to forward the AI call to a human agent's phone number
- Add a "Transfer" button on the Active Calls page that triggers this function with a target phone number
- Add a `transfer_numbers` table or use `app_settings` to store configured transfer destinations

#### 3. Inbound Call Handling
- Create `supabase/functions/retell-inbound-webhook/index.ts` to handle inbound call events from Retell
- When Retell receives an inbound call on your number, it POSTs to this webhook — the function creates an `active_calls` record and a `calls` record with `direction: 'inbound'`
- Add inbound call display to the Active Calls page (already supports it via the `direction` column)
- Retell handles IVR natively through agent configuration — no custom code needed

#### 4. Power Dialer Mode
- Update `useAutoDialer.ts` to support a `mode` parameter: `sequential` (current) or `power`
- Power mode: dial N leads simultaneously (configurable, e.g., 3), connect the first answered call, cancel the rest via Retell's cancel API
- Add a mode selector dropdown to the Call Queue page
- Create `supabase/functions/retell-cancel-call/index.ts` to cancel unanswered calls

### Files to create/modify

| File | Change |
|---|---|
| `supabase/functions/retell-webhook/index.ts` | Add AMD detection logic |
| `supabase/functions/retell-call/index.ts` | Add `enable_voicemail_detection` param |
| `supabase/functions/retell-transfer/index.ts` | New — transfer live call to human |
| `supabase/functions/retell-cancel-call/index.ts` | New — cancel in-progress call |
| `supabase/functions/retell-inbound-webhook/index.ts` | New — handle inbound calls |
| `src/pages/ActiveCalls.tsx` | Add Transfer button, inbound call display |
| `src/hooks/useAutoDialer.ts` | Add power dialer mode with parallel dialing |
| `src/pages/CallQueue.tsx` | Add dialer mode selector (Sequential / Power) |
| `supabase/config.toml` | Register new edge functions |

### Database
- Add `answered_by_machine` boolean column to `calls` table
- No other schema changes needed

