

## Contacts Page — Current Issues and Missing Features

### Critical Blocker: Page Won't Load

The Contacts page is stuck on "Loading contacts..." because of two issues:

1. **Broken `@tanstack/react-query`**: The earlier version update left the library in a broken state (`observer.getOptimisticResult` error). While `useLeads.ts` was reverted to not use it, **Index.tsx still uses `useQuery` and `useQueryClient`** on lines 4, 27, 45-80 for fetching lists, tags, and list members. These calls are crashing silently, preventing the page from rendering.

2. **CSV Import hardcodes old status**: `CsvImport.tsx` line 136 still uses `"Waiting to be called"` instead of `"Waiting"`.

### Fix Plan

**Step 1 — Fix the react-query crash in Index.tsx**
Remove all `useQuery`/`useMutation`/`useQueryClient` usage from `Index.tsx` and replace with plain `useState`/`useEffect` fetching (same pattern as `useLeads.ts`). This means:
- Fetch `contact_lists`, `list_members`, `tags`, `lead_tags` via `useState` + `useEffect` + `supabase` directly
- Replace `useMutation` for `assignToList` with a plain async function
- Remove `useQueryClient` — use local state setters to refresh data after mutations (tag toggle, bulk assign, list assign)

**Step 2 — Fix CSV Import status string**
Update `CsvImport.tsx` line 136: change `"Waiting to be called"` to `"Waiting"`.

### What's Currently "Turned On" (Working Once Fixed)

| Feature | Status |
|---|---|
| Contact list display with pagination (100/page) | Present |
| Search, status/consent/tag/list filters | Present |
| Inline cell editing (spreadsheet-style) | Present |
| Bulk select, delete, assign to list, assign tag | Present |
| CSV import with column mapping | Present (status bug) |
| Auto-dialer (Start Calling button) | Present |
| AI Assistant panel | Present |
| Call transcript viewer | Present |
| Analytics bar (counts) | Present |
| Tag picker per lead | Present |

### What's Missing / Not Turned On

| Feature | Notes |
|---|---|
| **Add Contact button in header** | Only accessible via inline row in table — no prominent header button |
| **CSV Export** | No way to download/export contacts |
| **Column sorting** | No click-to-sort on any column header |
| **Date range filter** | No filter by last called date or created date |
| **Bulk status update** | Can't change status for multiple selected contacts at once |
| **Refresh button** | No manual refresh without full page reload |
| **Empty state** | No helpful message when 0 contacts exist (just empty table) |
| **Contact count per filter** | Filters don't show how many contacts match each option |

### Technical Details

The fix replaces 4 `useQuery` calls and 1 `useMutation` with direct state management. A `refreshLists` and `refreshTags` helper will be created to re-fetch after mutations. This avoids the broken react-query entirely while maintaining the same UX.

