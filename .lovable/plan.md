

## Plan: RingCentral-Style Phone System Features

This is a large feature set. I'll break it into phases, starting with the highest-impact items that build on what already exists.

### What Already Exists
- Softphone widget (inbound ringing + answer via WebRTC)
- Outbound dialing via Retell (call queue, auto-dialer)
- Active Calls monitoring with live transcript, mute, transfer, end call
- Call History with full filtering, export, bulk actions
- Voicemail drops, warm transfer, DNC list
- SMS page (basic conversations view)
- Call recording storage in `recordings` bucket

### What's Missing (RingCentral Parity)

**Phase 1 — Core Softphone Enhancements** (this implementation)

1. **Full Softphone with Dial Pad**
   - Add a numeric dial pad to the softphone widget for manual outbound calls
   - Click-to-call from any lead record (already partially exists via call queue)
   - Recent calls list in the softphone panel
   - Call duration timer during active calls
   - Hold button (via Retell API or local mute)

2. **In-Call Controls on Softphone**
   - Mute/unmute microphone during web calls
   - Transfer button (warm/cold) with number input or quick-pick from warm transfer list
   - Add notes during call (inline notepad)
   - DTMF tone pad for IVR navigation

3. **Voicemail Inbox**
   - New page: `/voicemail-inbox` showing calls where `answered_by_machine = true` or `end_reason = 'voicemail_reached'`
   - Playback recordings, mark as read/unread, callback button
   - Badge count in sidebar for unread voicemails

4. **Missed Calls View**
   - Filter/section in Call History for missed/unanswered inbound calls (`direction = 'inbound'` + short duration or specific end_reason)
   - Desktop notification for missed calls

5. **Call Recording Playback Improvements**
   - Inline audio player in call history (already exists via AudioWaveformPlayer)
   - Download recording button
   - Voicemail-to-text: display transcript alongside recording

**Phase 2 — Routing & Availability**

6. **Ring Groups / Call Routing**
   - New `ring_groups` table: group name, member user IDs, ring strategy (simultaneous, round-robin)
   - Inbound webhook checks ring group membership and routes accordingly
   - Requires new DB migration

7. **Agent Availability Status**
   - Extend softphone online/offline toggle to persist in DB (`agent_status` table)
   - Show team availability on Active Calls page
   - Skip unavailable agents in routing

8. **IVR / Auto-Attendant**
   - Configure via Retell agent prompts (already possible through agent config)
   - Add IVR menu builder UI in Config tab

**Phase 3 — Analytics & Multi-Line**

9. **Enhanced Call Analytics Dashboard**
   - Call volume by hour/day heatmap
   - Inbound vs outbound trends
   - Average handle time, first-call resolution rate
   - Agent performance comparison

10. **Multi-Number Management**
    - UI to manage multiple phone numbers in `app_settings`
    - Assign numbers to agents or departments
    - Show which number was called on inbound

### Implementation Plan (Phase 1 — This Round)

**1. Upgrade Softphone Widget** (`src/components/InboundCallAlert.tsx` → rename to `Softphone.tsx`)
- Add dial pad with 0-9, *, # buttons
- "Call" button that invokes `retell-call` edge function with typed number
- Show active call timer, mute toggle, transfer quick-pick
- Recent calls dropdown (last 5 from `calls` table)
- Keep existing inbound ringing behavior

**2. Create Voicemail Inbox Page** (`src/pages/VoicemailInbox.tsx`)
- Query `calls` where `answered_by_machine = true` OR `end_reason` contains voicemail indicators
- List with: caller name/number, date, duration, recording player, transcript preview
- Mark read/unread (new `is_read` column on `calls` table)
- Callback button (triggers outbound call)

**3. Create Missed Calls View** (`src/pages/MissedCalls.tsx`)
- Query `calls` where `direction = 'inbound'` AND (`duration_seconds < 5` OR `call_status` in missed-type statuses)
- Similar layout to voicemail inbox
- Callback button

**4. Add Click-to-Call** on lead detail and leads table
- Small phone icon button next to phone numbers
- Triggers `retell-call` function and opens softphone

**5. Sidebar Navigation Updates** (`src/components/AppSidebar.tsx`)
- Add "Voicemail Inbox" and "Missed Calls" nav items
- Add notification badge for unread voicemails

### Database Migration
- Add `is_read` boolean column to `calls` table (default `false`) for voicemail read tracking

### Files to Create/Edit
| File | Action |
|------|--------|
| `src/components/InboundCallAlert.tsx` | Major rewrite → full softphone with dial pad, in-call controls |
| `src/pages/VoicemailInbox.tsx` | New page |
| `src/pages/MissedCalls.tsx` | New page |
| `src/components/AppSidebar.tsx` | Add nav items |
| `src/App.tsx` | Add routes |
| `calls` table | Add `is_read` column via migration |

