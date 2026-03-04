

## Active Calls Dashboard — Missing Features

After reviewing the full implementation, here is what is currently missing or incomplete:

### 1. Listen-In / Call Monitoring (Barge/Whisper)
The dashboard has no ability for a supervisor to silently listen to an active call. This is the core "listen in" feature. Retell's API supports monitor modes — we would add a **Listen** button per call row that opens an audio stream so a manager can hear the conversation live without the caller knowing.

### 2. Mute/Unmute Control
The `Mic`/`MicOff` icons are imported but never used. There is no mute toggle on active call rows.

### 3. Call Whisper
Related to listen-in — the ability for a supervisor to speak only to the agent (not the caller). This is a step beyond listen-in.

### 4. Barge-In
Allow a supervisor to join the call and speak to both parties.

### 5. Live Sentiment Indicator
No real-time sentiment signal on each call row (e.g., green/yellow/red indicator based on transcript analysis).

### 6. Call Recording Toggle
No ability to start/stop recording mid-call.

---

## Implementation Plan

### Task 1: Add Listen-In button per call row
- Add a **headphones icon button** to the actions column for each active call
- Clicking it opens a "Listen-In" dialog with an `<audio>` element
- Create a new edge function `retell-monitor-call` that calls Retell's API to get a monitor/listen stream URL
- The dialog shows call info, a live audio player, and a "Stop Listening" button

### Task 2: Add Mute/Unmute toggle
- Add a `Mic`/`MicOff` toggle button to each call row's actions
- Wire it to call `retell-cancel-call` or a new edge function that sends a mute command via Retell API
- Track muted state locally per call

### Task 3: Add Live Sentiment Indicator
- Add a colored dot (green/yellow/red) to each call row
- Use the live transcript data: when transcript updates, run a simple keyword-based sentiment check (positive/negative/neutral words)
- Show tooltip with sentiment label on hover

### Task 4: Add Whisper/Barge buttons (supervisor controls)
- Add "Whisper" and "Barge" buttons next to Listen-In (only visible to admin users)
- Whisper: opens audio connection where supervisor audio goes only to the agent
- Barge: opens audio connection where supervisor joins both sides
- These require corresponding Retell API calls via new edge functions

### File Changes
- **`src/pages/ActiveCalls.tsx`** — Add Listen-In, Mute, Whisper, Barge buttons and sentiment indicators to call rows; add Listen-In dialog with audio player
- **`supabase/functions/retell-monitor-call/index.ts`** (new) — Edge function to initiate call monitoring via Retell API
- **`supabase/functions/retell-mute-call/index.ts`** (new) — Edge function to toggle mute on a live call

