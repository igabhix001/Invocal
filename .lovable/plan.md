

## Contacts Dashboard — Missing Features

After auditing `Index.tsx`, `LeadsTable.tsx`, `LeadsFilter.tsx`, and `AnalyticsBar.tsx`, here is what is currently implemented and what is still missing.

### Already implemented
- Search by name/phone/reason/note
- Filters: status, consent, tag, list
- Spreadsheet-style table with inline editing and keyboard navigation
- Row selection with checkboxes, select all
- Bulk actions: delete, add to list, assign tag
- Pagination (100/page)
- Inline add row
- CSV import (via list picker dialog)
- Auto dialer with live status bar
- AI assistant side panel
- Analytics bar (total, called, waiting, failed, reached, interested)
- Transcript viewer for called leads

### Still missing

1. **Column sorting** — Headers are not clickable. No way to sort by name, status, AI score, sentiment, last called date, etc.

2. **Column visibility toggle** — All 18 columns always show. No dropdown to hide/show columns (same feature added to Call History).

3. **Bulk status update** — Can bulk delete/tag/assign list, but cannot change status for multiple selected contacts at once.

4. **CSV export** — No way to export the current filtered view as CSV.

5. **Confirmation dialog for bulk delete** — Bulk delete fires immediately with no confirmation. Should show an AlertDialog.

6. **AI score range filter** — No filter to narrow contacts by AI score range.

7. **Date filters** — No filter for created date or last called date.

8. **Loading skeleton** — Currently shows a full-page spinner. Should show skeleton rows in the table for a smoother loading experience.

### Implementation plan

**File: `src/components/LeadsTable.tsx`**
- Add `sortKey` / `sortDir` state and make column headers clickable to toggle sort. Sort the `pagedLeads` memo accordingly.
- Add `visibleColumns` state (Set) and a "Columns" dropdown in the bottom bar or as a prop, with checkboxes per column.
- Add a "Change Status" button in the bulk action bar that opens a dialog with a status select.
- Add confirmation AlertDialog for bulk delete.
- Accept `isLoading` prop and render Skeleton rows when true.

**File: `src/pages/Index.tsx`**
- Add a CSV export button to the header actions that exports `filteredLeads`.
- Pass `loading` as `isLoading` to LeadsTable instead of showing the full-page spinner.

**File: `src/components/LeadsFilter.tsx`**
- Add an AI score range filter (min/max number inputs in a popover).
- Add a date range filter (created date or last called) using the existing date picker pattern.

No database changes needed.

