

## Plan: Backfill Historical Retell Call Data

### Problem
Your database only has call data from when the webhook was configured. All previous Retell calls are missing. Retell provides a `POST /v2/list-calls` API that returns all historical call data including transcripts, recordings, costs, sentiment, etc.

### Approach
Create a backend function that fetches all historical calls from Retell's API and upserts them into the `calls` table. Add a "Sync Retell History" button in the Call History UI to trigger it.

### Changes

**1. New backend function: `supabase/functions/retell-sync-history/index.ts`**
- Calls Retell `POST https://api.retellai.com/v2/list-calls` with pagination (using `pagination_key`)
- For each call returned, maps all fields (transcript, recording_url, duration, cost, sentiment, agent_id, agent_name, from_number, to_number, e2e_latency, disconnection_reason, call_status, call_successful, batch_call_id, channel_type, public_log_url, scrubbed_recording_url, agent_version, user_sentiment)
- Tries to match each call to an existing lead by phone number (`from_number` or `to_number`)
- Upserts into `calls` table using `retell_call_id` as the unique key (skip duplicates)
- Uses `RETELL_API_KEY` secret (already configured)
- Returns count of synced calls

**2. UI: Add sync button to `src/pages/CallHistory.tsx`**
- Add a "Sync Retell History" button in the header area
- On click, calls `supabase.functions.invoke('retell-sync-history')`
- Shows loading spinner during sync, toast on completion with count
- Refreshes the call list query after sync

**3. Database: No schema changes needed**
- All required columns already exist in the `calls` table
- The function will need a fallback `user_id` for leads (will use the authenticated user or first admin)

### How it works
1. User clicks "Sync Retell History" button on Call History page
2. Backend function pages through all Retell calls via their API
3. Each call is matched to a lead by phone number if possible
4. Data is inserted/updated in the `calls` table, skipping existing records
5. UI refreshes to show all historical data

