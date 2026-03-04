

## Problem

The `retell-monitor-call` edge function is calling `POST https://api.retellai.com/v2/create-web-call` with `{ call_id, monitor_mode }`, but the Retell `create-web-call` endpoint requires `agent_id` (not `call_id`) and does not accept `monitor_mode` as a parameter. This causes Retell to return a non-2xx error.

Retell AI does **not** expose a public API endpoint for listen-in/whisper/barge call monitoring. Their monitoring is only available through the Retell dashboard UI.

## Plan

### 1. Replace the broken monitor approach with a Retell `get-call` polling approach

Since Retell doesn't offer a monitoring API, we should:

- **Remove the monitor edge function call** from the Listen-In/Whisper/Barge buttons
- **Repurpose the monitor dialog** as a **live transcript viewer** that polls the Retell `GET /v2/get-call/{call_id}` endpoint to fetch the latest transcript and call status in real-time
- This gives supervisors visibility into the call content without requiring audio streaming

### 2. Update `retell-monitor-call` edge function

Rewrite it to call `GET https://api.retellai.com/v2/get-call/{call_id}` instead of `POST create-web-call`. This fetches live call details including transcript, status, and sentiment.

### 3. Update ActiveCalls.tsx monitor handler

- `handleStartMonitor` will start a polling interval (every 3-5 seconds) that calls the updated edge function
- The monitor dialog will display the live transcript streamed from the call
- The Whisper/Barge buttons will show a tooltip explaining that audio monitoring requires the Retell dashboard
- Listen-In becomes "Live View" — a read-only transcript viewer

### 4. Simplify supervisor controls

- **Listen-In** button becomes **Live View** (opens transcript polling dialog)
- **Whisper** and **Barge** buttons get disabled with a tooltip: "Audio monitoring available via Retell dashboard"
- Mute button remains as-is (uses the separate `retell-mute-call` function)

### Files to change

- `supabase/functions/retell-monitor-call/index.ts` — Rewrite to call `GET /v2/get-call/{call_id}` 
- `src/pages/ActiveCalls.tsx` — Update monitor dialog to poll and display live transcript; rename Listen-In to Live View; disable Whisper/Barge with explanatory tooltips

