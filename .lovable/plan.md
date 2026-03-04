

## Contacts Dashboard — Remaining Enhancements

Five gaps identified in the last audit. Here is the plan to address each:

### 1. Sentiment Range Filter
Add a sentiment range filter popover to `LeadsFilter.tsx` (same pattern as AI Score filter), with min/max inputs 0–100. Wire into `Index.tsx` with `sentimentRange` state and apply in `filteredLeads` memo against `lead.lastCallSentiment`.

### 2. Inline Note Editing UX
In `LeadsTable.tsx`, replace the raw single-line input for the "note" column edit with a popover containing a `<textarea>` for multi-line editing. Triggered on double-click or Enter, with Save/Cancel buttons.

### 3. Row Detail Preview (Hover Card)
Add a `HoverCard` on the first name column in `LeadsTable.tsx` that shows a quick preview: full name, phone, status, AI score, sentiment, last call date, AI summary, and tags — without navigating away.

### 4. Saved Filter Presets
- Create a new database table `filter_presets` with columns: `id`, `user_id`, `name`, `filters` (jsonb), `created_at`.
- In `Index.tsx`, add a "Save Preset" button that serializes the current filter state to JSON and stores it.
- Add a "Presets" dropdown that lists saved presets and applies them on click.

### 5. Column Reordering (Skip)
Drag-and-drop column reordering requires a DnD library and significant complexity for marginal value. Recommend skipping this for now.

---

### Files to change

| File | Changes |
|---|---|
| `src/components/LeadsFilter.tsx` | Add sentiment range filter popover (Brain icon pattern) |
| `src/pages/Index.tsx` | Add `sentimentRange` state, wire to filter + `filteredLeads` memo; add filter preset save/load UI + logic |
| `src/components/LeadsTable.tsx` | Note column: popover textarea edit; First name column: HoverCard preview |
| **DB migration** | Create `filter_presets` table with RLS policies for user-owned rows |

### Technical notes
- Sentiment filter follows the exact same Popover + min/max Input pattern as the AI Score filter
- HoverCard uses `@radix-ui/react-hover-card` (already installed)
- Filter presets store `{ search, statusFilter, consentFilter, tagFilter, listFilter, aiScoreRange, sentimentRange, dateRange }` as JSONB
- RLS: users can only CRUD their own presets (`auth.uid() = user_id`)

