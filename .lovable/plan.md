

## Lead Contact Profile — GHL-Style Communication Hub

### What exists today
The `/leads/:id` page shows lead info, notes/follow-up fields, call history with transcripts, and AI tools (scoring, summarize, chat). Clicking a lead name in the contacts table navigates here. SMS, calendar, and calls are all on separate pages with no lead-specific context.

### What to build

Redesign `LeadDetail.tsx` into a **tabbed contact profile** with a left sidebar for contact info and a right content area with tabs:

**Left Panel (fixed ~320px)**
- Contact avatar/initials, name, phone, status badge, AI score
- Quick action buttons: Call, Text, Schedule
- Lead info fields (reason, consent, reached, interested, source)
- Tags display
- Notes + follow-up (editable, auto-save)

**Right Panel (tabs)**

| Tab | Content |
|---|---|
| **Activity** | Unified timeline of all interactions (calls, SMS, calendar events, notes) sorted by date, with icons per type |
| **Calls** | Existing call history with transcripts, summarize/analyze buttons, audio playback |
| **SMS** | Conversation thread (like iMessage/GHL) — shows `sms_messages` for this lead, with a compose input at the bottom to send new messages |
| **Calendar** | List of `calendar_events` for this lead + button to schedule a new event (inline date/time picker that inserts into `calendar_events`) |
| **AI** | AI Score, AI Summary, AI Chat Panel (existing functionality moved here) |

### Database
No schema changes needed. All tables already exist:
- `calls` — has `lead_id`
- `sms_messages` — has `lead_id`
- `calendar_events` — has `lead_id`

### Files to create/modify

| File | Change |
|---|---|
| `src/pages/LeadDetail.tsx` | Full rewrite — two-panel layout with left sidebar + right tabbed area |
| `src/components/lead-detail/LeadSidebar.tsx` | New — contact info panel with quick actions |
| `src/components/lead-detail/ActivityTab.tsx` | New — unified timeline merging calls, SMS, events |
| `src/components/lead-detail/CallsTab.tsx` | New — extracted from current LeadDetail call history |
| `src/components/lead-detail/SmsTab.tsx` | New — conversation thread with compose input, fetches/inserts `sms_messages` for this lead |
| `src/components/lead-detail/CalendarTab.tsx` | New — shows events for this lead + schedule new event form |
| `src/components/lead-detail/AiTab.tsx` | New — AI score, summary, chat panel (moved from current page) |

### Key behaviors
- **SMS send**: Insert into `sms_messages` table with `lead_id`, `user_id`, `direction: 'outbound'`, `body`
- **Schedule event**: Insert into `calendar_events` with `lead_id`, `user_id`, `title`, `start_time`, `end_time`
- **Quick Call button**: Triggers the existing `retell-call` edge function with the lead's phone
- **Activity timeline**: Single query combining calls + sms_messages + calendar_events, sorted by timestamp, rendered with type-specific icons

