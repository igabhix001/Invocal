## Plan: Inbound Calling Ability

### What Already Exists

- `retell-inbound-webhook` edge function that receives inbound calls, matches callers to leads by phone, and inserts into `active_calls` + `calls` tables
- `active_calls` table has a `direction` column (defaults to `'outbound'`)
- `calls` table has a `direction` column
- Active Calls page shows all calls with real-time updates

### What's Missing

1. **Inbound webhook doesn't set direction on `active_calls**` — it inserts records but never sets `direction: 'inbound'`, so they appear as outbound
2. **Unknown callers don't get a lead created** — if no matching phone is found, the call record is skipped entirely (no `calls` row inserted)
3. **UI doesn't show inbound vs outbound** — Active Calls page has no direction badge or filter
4. **No inbound agent configuration** — nowhere to set which Retell agent handles inbound calls

### Changes

**1. Fix `retell-inbound-webhook` edge function**

- Set `direction: 'inbound'` when inserting into `active_calls`
- Auto-create a new lead (source: `'inbound_call'`) when the caller's phone doesn't match any existing lead, so a `calls` record is always created
- Always insert a `calls` record (even for new leads)

**2. Update Active Calls UI (`src/pages/ActiveCalls.tsx`)**

- Add inbound/outbound direction badge (PhoneIncoming/PhoneOutgoing icons) on each call row
- Add a filter toggle to show All / Inbound / Outbound calls
- Update KPI cards to show inbound vs outbound counts from active calls (not just today's history)

**3. Add Inbound Agent setting to Config tab (`src/components/retell/ConfigTab.tsx`)**

- Add a setting for `retell_inbound_agent_id` in `app_settings`
- The inbound webhook will read this setting to know which agent to reference

**4. Update `retell-webhook` to handle inbound call endings**

- Currently relies on `metadata.lead_id` for fallback matching — for inbound calls, the `lead_id` is set via the inbound webhook, so the existing `retell_call_id` match should work. No changes needed here.

### No database migration needed

- All required columns (`direction` on both tables) already exist

I need web app softphone and ring my system when calls come back in ability to answer live or have agent answer