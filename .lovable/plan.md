

## Finding AI Agent Leads and Booked Appointments

Right now, the AI agent creates leads with `reason: 'Booked via AI agent call'` and calendar events with `booking_source: 'ai_agent'`. The Source filter on the Contacts page already filters by "AI Agent" by checking the `reason` field for that text. However, this approach is fragile and there is no way to see which leads actually have calendar bookings.

Here is what needs to change:

### 1. Add a `source` column to leads table
Instead of inferring source from the `reason` text, add a proper `source` column (`text`, default `'manual'`). Update the AI agent booking function to set `source: 'ai_agent'` when creating leads. Backfill existing leads where reason contains "ai agent".

**Database migration:**
- Add `source` column to `leads` (default `'manual'`)
- Backfill: set `source = 'ai_agent'` where `reason ILIKE '%ai agent%'`, `source = 'csv'` where `reason ILIKE '%csv%'`

### 2. Add a `has_booking` indicator to the Contacts table
Join `calendar_events` (where `booked_by_lead_id = lead.id` and `is_booking = true`) to show a calendar badge on leads that have appointments booked.

**File: `src/hooks/useLeads.ts`** — Fetch lead bookings from `calendar_events` or expose a `hasBooking` flag derived from a separate query.

**File: `src/pages/Index.tsx`** — Query `calendar_events` where `is_booking = true`, build a `leadHasBooking` map, pass to table. Add a "Booked" filter option to the Source dropdown.

### 3. Update Source filter to use the new column
**File: `src/pages/Index.tsx`** — Change `filteredLeads` to check `lead.source` instead of parsing `reason`. Add a `"booked"` source option that cross-references calendar events.

**File: `src/components/LeadsFilter.tsx`** — Add "Booked (Calendar)" option to the Source dropdown.

### 4. Show booking badge in the table
**File: `src/components/LeadsTable.tsx`** — Add a small calendar icon or "Booked" badge next to the lead name or status when `leadHasBooking[lead.id]` is true. Clicking it navigates to the Calendar page.

### 5. Update the AI agent edge function
**File: `supabase/functions/retell-booking/index.ts`** — Set `source: 'ai_agent'` when inserting new leads.

### Summary of changes

| File | Change |
|---|---|
| DB migration | Add `source` column to leads, backfill |
| `supabase/functions/retell-booking/index.ts` | Set `source: 'ai_agent'` on lead insert |
| `src/pages/Index.tsx` | Query calendar bookings, build booking map, update source filter logic |
| `src/components/LeadsFilter.tsx` | Add "Booked (Calendar)" option to Source dropdown |
| `src/components/LeadsTable.tsx` | Show booking badge on leads with calendar appointments |
| `src/hooks/useLeads.ts` | Include `source` field in Lead type |

