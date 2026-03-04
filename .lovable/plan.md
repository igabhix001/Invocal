

## Google Calendar Sync Integration

### Overview
Build a two-way Google Calendar sync so that:
1. When someone books via the AI agent or booking page, it creates a Google Calendar event
2. When checking availability, existing Google Calendar events block those time slots
3. Users can connect/disconnect their Google account from the Calendar settings

### Requirements
- Google Cloud project with Calendar API enabled
- OAuth2 credentials (Client ID + Client Secret)
- A `google-calendar-sync` edge function to handle token exchange and API calls

### Architecture

```text
┌─────────────┐     ┌──────────────────────┐     ┌──────────────┐
│ Booking Page │────▶│ book-appointment     │────▶│ google-cal   │
│ / AI Agent   │     │ (edge fn)            │     │ sync (edge)  │
└─────────────┘     └──────────────────────┘     └──────┬───────┘
                                                        │
                    ┌──────────────────────┐            ▼
                    │ check-availability   │◀───── Google Calendar
                    │ (edge fn)            │       API v3
                    └──────────────────────┘
```

### Step-by-step Plan

**Step 1 — Database: Store Google tokens**
- New table `google_calendar_tokens` with columns: `user_id`, `access_token`, `refresh_token`, `token_expiry`, `calendar_id` (default "primary")
- RLS: users manage only their own row

**Step 2 — Edge function: `google-calendar-sync`**
Actions:
- `get_auth_url` — returns Google OAuth consent URL
- `exchange_code` — exchanges auth code for tokens, stores in DB
- `create_event` — creates a Google Calendar event from a `calendar_events` row
- `list_events` — fetches busy times from Google Calendar for a date range
- `disconnect` — removes stored tokens

Needs secrets: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`

**Step 3 — Update `check-availability` edge function**
- After generating local slots, also call Google Calendar's freebusy API via stored tokens
- Merge Google busy times with local calendar_events to produce final available slots

**Step 4 — Update `book-appointment` and `retell-booking` edge functions**
- After successfully inserting a `calendar_events` row, call `google-calendar-sync` to create the event in Google Calendar too

**Step 5 — Calendar page UI**
- Add "Connect Google Calendar" button in the Calendar page header
- OAuth flow: redirect to Google consent → callback with code → exchange via edge function
- Show connected status with disconnect option
- Show a badge on events that are synced to Google

### Secrets Needed
Two new secrets required before implementation:
- `GOOGLE_CLIENT_ID` — from Google Cloud Console
- `GOOGLE_CLIENT_SECRET` — from Google Cloud Console

I'll walk you through creating these in Google Cloud Console when we start implementation.

