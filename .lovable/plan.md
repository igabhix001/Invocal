

## Problem: All `calls` table RLS policies are RESTRICTIVE

The root cause of calls firing simultaneously is that `waitForCallToComplete` polls the `calls` table, but the query always returns `null` for non-admin users due to misconfigured RLS policies.

**The bug:** The `calls` table has two SELECT policies, both marked as `RESTRICTIVE`:
1. "Admins can view all calls" — requires `has_role(auth.uid(), 'admin')`
2. "Users can view own calls" — requires `is_lead_owner(lead_id)`

With `RESTRICTIVE`, **ALL** policies must pass. So a non-admin user fails policy #1 and sees zero rows. The polling function gets `null`, interprets the status as neither "initiated" nor "in-progress", and immediately proceeds to the next call.

**The fix:** Change the user-facing SELECT, INSERT, UPDATE, and DELETE policies on the `calls` table from RESTRICTIVE to PERMISSIVE. This way "admin OR own lead" logic works correctly.

### Changes

1. **Database migration** — Drop and recreate all 6 `calls` RLS policies as PERMISSIVE instead of RESTRICTIVE:
   - Admins can view all calls (SELECT, PERMISSIVE)
   - Users can view own calls (SELECT, PERMISSIVE)
   - Users can create calls for own leads (INSERT, PERMISSIVE)
   - Users can update own calls (UPDATE, PERMISSIVE)
   - Users can delete own calls (DELETE, PERMISSIVE)
   - Admins can update all calls (UPDATE, PERMISSIVE)

2. **Same fix for `active_calls`** — The `active_calls` table has the same RESTRICTIVE problem, which was the original reason `waitForSlot` didn't work. Fix all its policies to PERMISSIVE too.

No frontend code changes needed — the polling logic in `CallQueue.tsx` is correct; it just can't read data due to RLS.

