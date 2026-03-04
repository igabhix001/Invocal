

## Call History Dashboard — Missing Features

After reviewing `src/pages/CallHistory.tsx`, here is what the dashboard currently has and what is missing:

### What exists today
- Stats bar (total calls, today, avg duration, transcripts, recordings)
- Spreadsheet-style table with 16 columns (name, phone, status, tags, date, duration, intent, sentiment, quality, AI score, summary, note, reached, interested, recording)
- Pagination (100 per page)
- Call detail dialog with recording playback, transcript, AI summary

### What is missing

**1. Search and Filters**
- No search by contact name or phone number
- No date range picker (filter calls from last 7 days, this month, custom range)
- No filter by intent, sentiment range, or call status
- The LeadsFilter component exists but is not used here

**2. Column Sorting**
- Table headers are static — clicking them does nothing
- Should support sorting by date, duration, sentiment, quality, AI score

**3. CSV/Data Export**
- No way to export call history data to CSV

**4. Call Direction**
- The `calls` table has no `direction` column (inbound vs outbound) — all calls look the same

**5. Real-time Updates**
- Table does not auto-refresh when new calls come in (no Supabase realtime subscription)

**6. Bulk Actions**
- No row selection checkboxes
- No bulk delete, bulk export, or bulk tag assignment

### Recommended Implementation Plan

**Phase 1 — Search, Filters, Sorting (highest impact)**
- Add a filter bar above the table with: text search (name/phone), date range picker, intent dropdown, sentiment range slider
- Make column headers clickable for ascending/descending sort
- All filtering and sorting done client-side on the already-fetched data

**Phase 2 — CSV Export**
- Add an "Export CSV" button in the stats bar
- Generate CSV from the current filtered/sorted view and trigger browser download

**Phase 3 — Real-time Updates** (optional)
- Subscribe to `calls` table via Supabase realtime to auto-append new rows

**Phase 4 — Call Direction** (requires DB change)
- Add `direction` column to `calls` table
- Show inbound/outbound badge in the table
- Add direction filter

### Files to change
- `src/pages/CallHistory.tsx` — add filter bar, sortable headers, export button
- Migration — if adding `direction` column to `calls` table

