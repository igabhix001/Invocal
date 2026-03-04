

## What's Actually Happening

The lead detail page and contact profile **are working** — I verified this by navigating to a contact (Stephen Sorel) and confirming all tabs (Activity, Calls, SMS, Calendar, AI) render correctly with the two-panel GHL-style layout.

The real issue is a **race condition on the Contacts page** that makes it appear broken:

1. `useLeads` fires immediately with `activeSubAccountId = null` (sub-account context hasn't loaded yet)
2. With `null`, it fetches ALL leads without a sub-account filter
3. Then `SubAccountProvider` resolves and sets `activeSubAccountId` to the EnerWay sub-account ID
4. This triggers a re-fetch, but during the transition the table briefly shows "0 total contacts" with empty skeleton rows
5. The 17k records then load across ~18 paginated API calls, taking 5-8 seconds total

## Fix Plan

### 1. Prevent premature data fetching
In `src/hooks/useLeads.ts`, don't fetch until the sub-account context has finished loading. Import the `loading` state from `useSubAccount` and skip the fetch while it's true.

### 2. Show proper loading state
In `src/pages/Index.tsx`, show a clear loading indicator (spinner or skeleton with "Loading contacts..." text) instead of rendering an empty table with "0 total contacts" — which looks like the data is missing.

### Files to change
| File | Change |
|---|---|
| `src/hooks/useLeads.ts` | Wait for sub-account `loading` to be `false` before fetching |
| `src/hooks/useSubAccount.tsx` | Expose `loading` (already exposed) |
| `src/pages/Index.tsx` | Show loading indicator while leads are being fetched |

