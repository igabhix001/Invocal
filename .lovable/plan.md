

## Problem

All 17,001 leads have `sub_account_id = NULL`. After creating the "EnerWay" sub-account, the `useSubAccount` context sets `activeSubAccountId` to that sub-account's ID. Then `useLeads` filters with `.eq("sub_account_id", subAccountId)`, which returns 0 results because no leads have that sub_account_id.

## Fix

Two changes needed:

### 1. Assign existing leads to the sub-account (data fix)
Run an UPDATE to set `sub_account_id` on all existing leads that currently have NULL, assigning them to the "EnerWay" sub-account (`75aa0302-dbf9-41ae-8777-d28210d4d702`). Also do the same for `calls`, `campaigns`, `calendar_events`, `contact_lists`, `tags`, and other data tables that have `sub_account_id`.

### 2. Add "All Accounts" option to the Account Switcher
In `AccountSwitcher.tsx` and `useSubAccount.tsx`, allow setting `activeSubAccountId` to `null` (meaning "show all"). This way agency owners can view data across all sub-accounts, similar to GHL's agency-level view.

In `useLeads.ts`, the existing logic already handles `null` correctly (skips the `.eq` filter), so no change needed there.

### Files to change
| File | Change |
|---|---|
| Data update (INSERT tool) | Set `sub_account_id` on all NULL rows across leads, calls, campaigns, etc. |
| `src/components/AccountSwitcher.tsx` | Add "All Accounts" option at top of dropdown |

