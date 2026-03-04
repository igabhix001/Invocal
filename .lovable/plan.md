

## Remaining Call History Features

After auditing the current implementation, these four features are still missing:

### 1. Bulk Status Update
Add a "Change Status" button to the bulk action toolbar that opens a dialog to set a new lead status for all selected calls' leads.

### 2. Column Visibility Toggle
Add a dropdown button (e.g. "Columns") in the filter bar that shows checkboxes for each of the 17 columns, letting users hide/show columns. Persist selection in component state.

### 3. Loading Skeleton
Show skeleton rows while the `calls` query is loading instead of an empty table.

### 4. Duration Range Filter
Add a popover with min/max inputs (in minutes) to filter calls by duration range.

### Implementation

**File: `src/pages/CallHistory.tsx`**

- Add `visibleColumns` state (Set of column keys, defaulting to all)
- Add a `Columns` dropdown button in the filter bar with checkboxes for each column
- Filter the `columns` array by `visibleColumns` when rendering headers and cells
- Add `durationRange` state `[min, max]` in seconds, add a Duration filter popover with two number inputs (minutes)
- Apply duration filter in the `filteredCalls` memo
- Add a "Change Status" button in the bulk toolbar that opens a dialog with a status select dropdown and calls `supabase.from("leads").update({ status }).in("id", leadIds)`
- Use the `isLoading` return from `useQuery` to render `<Skeleton />` rows when data is loading

No database changes needed.

