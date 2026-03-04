
Based on the current `src/pages/CallHistory.tsx`, here’s what is still missing in the Call History dashboard:

1) Bulk actions
- No row checkboxes
- No “select all” behavior
- No bulk delete / bulk tag assignment / bulk export for selected rows

2) Advanced score filtering
- No sentiment range filter (min/max or slider)
- No call quality range filter

3) Lead status filtering
- Table shows lead status, but filter bar has no status dropdown (Waiting, Calling..., Called, Failed)

4) Date filter presets (if desired)
- Custom date range exists, but no quick presets like “Last 7 days”, “This month”, “Last 30 days”

5) Bulk-safe UX states
- No selected-row count, no bulk action toolbar, no confirmation modal for destructive bulk actions

Implementation plan (remaining scope):
- Phase 1: Add filter controls (status + sentiment range + quality range + optional date presets)
- Phase 2: Add row selection model (checkbox column, select all on page, clear selection)
- Phase 3: Add bulk toolbar actions (bulk export selected, bulk delete selected, bulk tag assignment)
- Phase 4: Add guardrails (confirm dialogs, disabled/loading states, success/error toasts)

Technical notes:
- Current filtering/sorting/export is client-side and can be extended without immediate backend changes.
- Bulk delete/tag actions will require batched database mutations with existing ownership/RLS rules.
- Keep realtime subscription as-is, but clear or reconcile selected rows after live updates to avoid stale selection state.
