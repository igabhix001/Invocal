

## Plan: Merge Contacts into Leads (Single Unified Page)

### Approach

Merge the unique Contacts features into the Leads page, then remove the Contacts page entirely.

### What moves from Contacts → Leads page

1. **List membership column** — show which lists each lead belongs to (the colored badges)
2. **Bulk "Add to List" action** — when leads are selected, show the "Add to List" button + dialog
3. **CSV Import with list context** — the import button that asks which list to target first
4. **Stats row enhancement** — add "In Lists" stat card alongside existing analytics bar

### What stays as-is on Leads page

- Analytics bar, filters, AI assistant panel, call transcript dialog, inline editing, add/delete

### Cleanup

- Delete `src/pages/Contacts.tsx`
- Remove `/contacts` route from `App.tsx`
- Remove "Contacts" from sidebar in `AppSidebar.tsx`
- The "Leads" sidebar item becomes the single entry point for all contact/lead management

### Files changed

| File | Change |
|---|---|
| `src/pages/Index.tsx` | Add list membership display, bulk assign-to-list, CSV import with list picker |
| `src/components/LeadsTable.tsx` | Add "Lists" column showing list badges per lead; integrate bulk selection for list assignment |
| `src/App.tsx` | Remove `/contacts` route and import |
| `src/components/AppSidebar.tsx` | Remove "Contacts" nav item |
| `src/pages/Contacts.tsx` | Delete |

