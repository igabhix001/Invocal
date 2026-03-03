

## Plan: Auto-mapped Standard Headers + Custom Fields per List

### Problem
Contacts currently have fixed columns. When importing CSVs with extra columns beyond the standard ones, there's no way to store or display that data. Users need per-list custom fields.

### Approach

#### 1. Database Migration — Two new tables

**`list_custom_fields`** — defines custom column headers per list:
```sql
CREATE TABLE list_custom_fields (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_id uuid REFERENCES contact_lists(id) ON DELETE CASCADE NOT NULL,
  field_name text NOT NULL,
  field_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(list_id, field_name)
);
```

**`list_member_custom_values`** — stores values for each lead's custom fields:
```sql
CREATE TABLE list_member_custom_values (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  list_member_id uuid REFERENCES list_members(id) ON DELETE CASCADE NOT NULL,
  field_id uuid REFERENCES list_custom_fields(id) ON DELETE CASCADE NOT NULL,
  value text DEFAULT '',
  UNIQUE(list_member_id, field_id)
);
```

RLS on both tables scoped through the list ownership chain (same pattern as `list_members`).

#### 2. Define standard headers with auto-mapping

The standard contact headers that always exist and auto-map from CSV:
- First Name, Last Name, Phone (required)
- Status, Reason, Consent, Reached, Interested, Time Preference, Follow Up, Note

These map to the existing `leads` table columns. No change needed — the current `CsvImport.tsx` already does this.

#### 3. CSV Import enhancement — handle extra columns

After standard auto-mapping, any **unmapped CSV columns** are presented as candidates for custom fields:
- Show a section: "These columns don't match standard fields. Create custom fields for them?"
- Each unmapped column gets a checkbox + editable field name (pre-filled with the CSV header)
- On import, create `list_custom_fields` entries for selected extras, then store values in `list_member_custom_values`

This requires the CSV import to know which list the contacts are being imported into.

#### 4. Update Contacts page — add CSV import with list context

- Add a CSV import button to the Contacts page (currently missing — only on leads page)
- Import flow: user picks a target list first, then uploads CSV
- Standard columns auto-map to leads table; extra columns create custom fields on that list

#### 5. Lists page — manage custom fields

- When viewing/editing a list, show its custom fields
- Add ability to manually add/remove custom field headers
- When viewing contacts in a list, display custom field columns alongside standard ones

### Files changed

| File | Change |
|---|---|
| **DB migration** | Create `list_custom_fields` and `list_member_custom_values` tables with RLS |
| `src/components/CsvImport.tsx` | Add optional `listId` prop; after standard mapping, show extra columns as custom field candidates; save custom values on import |
| `src/pages/Contacts.tsx` | Add CSV import button with list selection step |
| `src/pages/Lists.tsx` | Add custom fields management to list edit dialog; show custom columns when viewing list members |

