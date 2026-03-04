

## Agency View & Sub-Accounts — GHL-Style Multi-Tenant Architecture

This is a significant architectural addition. Currently, the app has a flat model: each user owns their own data. To replicate GHL's Agency/Sub-Account pattern, we need a multi-tenant layer on top.

### Concept

- **Agency**: The top-level owner (admin). Sees all sub-accounts, aggregate metrics, and can impersonate/switch into any sub-account.
- **Sub-Account**: An isolated workspace (essentially a "team" or "client account") with its own leads, campaigns, calls, calendar, settings, etc. Each sub-account can have its own users.

### Database Changes

**New tables:**

| Table | Purpose |
|---|---|
| `agencies` | Agency entity (id, owner_user_id, name, logo_url, created_at) |
| `sub_accounts` | Sub-accounts under an agency (id, agency_id, name, status, settings jsonb, created_at) |
| `sub_account_members` | Maps users to sub-accounts with a role (id, sub_account_id, user_id, role, created_at) |

**Modify existing tables:**
- Add `sub_account_id` (nullable, uuid) to: `leads`, `calls`, `campaigns`, `contact_lists`, `calendar_events`, `tags`, `filter_presets`, `email_templates`, `voicemail_templates`, `workflows`, `triggers`, `dnc_numbers`, `sms_messages`
- Backfill: create a default sub-account for the current agency, assign all existing data to it

**RLS updates:**
- All data tables get an additional RLS check: user must be a member of the sub-account that owns the row
- Security definer function: `is_sub_account_member(_user_id uuid, _sub_account_id uuid)` and `is_agency_owner(_user_id uuid, _agency_id uuid)`

### New Pages

| Route | Page | Description |
|---|---|---|
| `/agency` | AgencyDashboard | Aggregate metrics across all sub-accounts, list of sub-accounts with KPIs |
| `/agency/accounts` | SubAccountsList | Grid/table of all sub-accounts with search, status, lead count, call count |
| `/agency/accounts/:id` | SubAccountDetail | View/edit a single sub-account's settings, members, and quick stats |

### UI Changes

1. **Account Switcher** — Add a dropdown to the sidebar header (below the brand) that shows the current sub-account name and lets agency owners switch between sub-accounts. Regular users see only their assigned account.

2. **Agency View page** — Top-level dashboard with:
   - Total sub-accounts, total leads, total calls, total revenue across all accounts
   - Sub-account cards showing name, status (active/paused), lead count, call count, last activity
   - Quick actions: create new sub-account, switch into account

3. **Sub-Account Detail** — Settings for a single sub-account:
   - Name, status, timezone, AI agent config
   - Member management (invite users, set roles within the sub-account)
   - Usage stats specific to that account

### Data Flow

- A React context (`SubAccountContext`) holds the currently active `sub_account_id`
- All data-fetching hooks (`useLeads`, `useCalls`, etc.) filter by the active sub-account
- Agency owners can set the active sub-account via the switcher; this re-fetches all data
- When creating new records (leads, calls, etc.), `sub_account_id` is automatically set from context

### Files to Create/Change

| File | Action |
|---|---|
| DB migration | Create `agencies`, `sub_accounts`, `sub_account_members` tables; add `sub_account_id` to data tables; RLS policies |
| `src/hooks/useSubAccount.tsx` | New context + provider for active sub-account |
| `src/components/AccountSwitcher.tsx` | New dropdown component for sidebar |
| `src/components/AppSidebar.tsx` | Add AccountSwitcher + Agency nav items |
| `src/pages/AgencyDashboard.tsx` | New page — aggregate view |
| `src/pages/SubAccountsList.tsx` | New page — list all sub-accounts |
| `src/pages/SubAccountDetail.tsx` | New page — single sub-account settings |
| `src/App.tsx` | Add routes, wrap with SubAccountProvider |
| `src/hooks/useLeads.ts` | Filter by active sub_account_id |
| `src/pages/Index.tsx` | Pass sub_account_id to queries |
| All data-fetching pages | Include sub_account_id in queries and inserts |

### Implementation Order

1. Database migration (tables + columns + RLS)
2. SubAccountContext provider + AccountSwitcher component
3. Agency Dashboard + Sub-Accounts List pages
4. Sub-Account Detail page with member management
5. Update all data hooks to filter by active sub-account
6. Update sidebar navigation with agency section + switcher

