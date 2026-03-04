

## Plan: Add Missing Retell Call History Columns

### What's needed
The user wants the Call History table to match Retell's call log fields exactly. Comparing the requested list against what exists:

| Requested Field | Current State | Action |
|---|---|---|
| Agent (Name) | Exists as "Agent Name" | Rename label to "Agent" |
| Call ID | Exists as "Session ID" (retell_call_id) | Rename label to "Call ID", make visible by default |
| Batch Call ID | Not in DB | Add column to DB + webhook + UI |
| Type | Exists as "Channel Type" | Rename label to "Type" |
| Duration | Exists | No change |
| From | Exists | Make visible by default |
| To | Exists | Make visible by default |
| User Sentiment | Exists | No change |
| Disconnection Reason | Exists as "End Reason" | Rename label to "Disconnection Reason" |
| Call Status | Exists as "Session Status" | Rename label to "Call Status" |
| Call Successful | Not in DB | Add column to DB + webhook + UI |
| E2E Latency | Exists | Make visible by default |
| Cost | Exists | No change |

### Changes

**1. Database migration**
- Add two columns to `calls` table:
  - `batch_call_id text` (nullable)
  - `call_successful boolean` (nullable)

**2. Webhook update** (`supabase/functions/retell-webhook/index.ts`)
- Extract `batch_call_id` and `call_successful` from the Retell payload and include in the update payload.

**3. Call History UI** (`src/pages/CallHistory.tsx`)
- Rename column labels to match Retell naming:
  - "Agent Name" → "Agent"
  - "Session ID" → "Call ID"
  - "Channel Type" → "Type"
  - "End Reason" → "Disconnection Reason"
  - "Session Status" → "Call Status"
- Add two new column entries: "Batch Call ID" and "Call Successful"
- Update default visibility: make Call ID, From, To, E2E Latency visible by default
- Add render cases for the two new columns in the switch statement
- Reorder columns to match the user's requested order

