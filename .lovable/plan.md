

# Phase 8: Full Production Hardening — 30 Items

This is a massive scope covering security, data, UX, notifications, advanced features, multi-tenancy, and launch prep. Below is the implementation plan organized into batches.

---

## Batch 1: Security & Auth (5 items)

### 1. Disable auto-confirm email signups
- Use the `configure-auth` tool to set `enable_signup = true` and `autoconfirm = false`
- Update `Auth.tsx` to show a "Check your email to verify" message after signup and prevent login until verified
- Add a `/verify-email` info page explaining the flow

### 2. Password strength requirements
- Add Zod schema validation on the Auth signup form: min 8 chars, 1 uppercase, 1 number, 1 special char
- Show inline validation feedback below the password field
- Server-side: Supabase already enforces min 6; we add client-side UX for stronger requirements

### 3. Session timeout & refresh
- Create a `useSessionTimeout` hook that tracks last activity (mouse/key events)
- After 30 min inactivity, call `supabase.auth.signOut()` and redirect to `/auth`
- Wrap in `AuthProvider` so it's global

### 4. RLS audit
- Review all 30+ tables' RLS policies (already provided in context) — most look correct
- Fix: `active_calls` uses RESTRICTIVE policies causing AND logic; convert admin+user SELECT to PERMISSIVE (already noted in memory)
- Verify `webhook_configs` and `notification_preferences` have proper user_id scoping (they do)
- No migration needed unless issues found during implementation

### 5. Rate limiting on edge functions
- Add a simple in-memory rate limiter to critical edge functions (`retell-call`, `send-sms`, `send-email`, `ai-assistant`)
- Pattern: check a `rate_limits` table or use Deno KV (not available), so use a lightweight approach: track requests per IP/user in the function and return 429 if exceeded
- Simpler approach: add a `rate_limit_check` helper that queries a `rate_limit_log` table and rejects if >N requests in last M seconds

---

## Batch 2: Data & Reliability (5 items)

### 6. Pagination on leads/calls tables
- `useLeads` already paginates in 1000-row chunks — good
- `CallHistory.tsx` already has `PAGE_SIZE = 100` with client-side pagination
- Add server-side cursor pagination to `CallHistory` (use `.range()` with page state)
- Dashboard queries (`select("*")` on leads/calls) need `.limit()` or aggregation to avoid loading all data

### 7. Retell history sync
- `retell-sync-history` edge function already exists and works
- Add a "Sync History" button to the Retell dashboard Overview tab
- Show progress/result toast after sync completes

### 8. Database indexes
- Migration to add indexes on: `leads(user_id, created_at)`, `leads(phone)`, `calls(lead_id, created_at)`, `calls(retell_call_id)`, `calls(created_at)`, `audit_logs(user_id, created_at)`

### 9. Error boundary components
- Create `ErrorBoundary.tsx` React class component with fallback UI
- Wrap main app content in `App.tsx` with the error boundary
- Show "Something went wrong" card with retry button

### 10. Offline/network error handling
- Add `onError` handler to QueryClient config for global toast on network failures
- Add retry logic (TanStack Query already retries 3x by default — configure `retryDelay`)
- Show a persistent banner when `navigator.onLine` is false

---

## Batch 3: UX & Mobile (5 items)

### 11. Mobile-optimized lead detail
- Create a `LeadDetailSheet.tsx` using `Drawer` (vaul) component for mobile
- On mobile viewports, lead detail opens as bottom sheet instead of navigating to `/leads/:id`
- Use `use-mobile.tsx` hook to detect viewport

### 12. Pull-to-refresh on mobile
- Add touch-based pull-to-refresh to the Contacts list and Call History
- Implement using touch event handlers that trigger `fetchLeads()` / `refetch()`

### 13. Keyboard shortcuts
- Create `useKeyboardShortcuts` hook
- `Cmd+K` / `Ctrl+K` opens a command palette (using existing `cmdk` dependency)
- `J/K` for navigating lead rows, `Enter` to open detail

### 14. Dark mode toggle
- Already using `next-themes` — add a theme toggle button to the sidebar footer or header
- Use `useTheme()` hook, cycle between light/dark/system

### 15. Onboarding wizard
- Create `OnboardingWizard.tsx` — multi-step dialog shown on first login
- Steps: Welcome → Connect Retell API key → Import first contacts → Configure agent
- Track completion in `profiles` table (add `onboarding_completed` boolean column)

---

## Batch 4: Notifications & Realtime (4 items)

### 16. Realtime call updates
- Migration: `ALTER PUBLICATION supabase_realtime ADD TABLE public.active_calls, public.calls;`
- Subscribe in `Dashboard.tsx` and `ActiveCalls.tsx` to get live updates
- Update call status cards in real-time

### 17. Browser push notifications
- Request notification permission on login
- Use `Notification` API for missed calls and new leads
- Trigger from realtime subscription events

### 18. In-app notification center
- Create `notifications` table (id, user_id, title, body, read, created_at)
- Add bell icon to `DashboardLayout` header with unread count badge
- Dropdown shows recent notifications with mark-as-read

### 19. Sound alerts for inbound calls
- Add audio file for ring tone
- Play via `Audio` API when `InboundCallAlert` detects a new inbound call
- Respect user's notification preferences (`push_inbound_call`)

---

## Batch 5: Advanced Features (5 items)

### 20. Bulk actions on leads
- Already have `deleteLeads` for bulk delete
- Add bulk tag assignment and bulk status change
- Add a floating action bar when rows are selected with Tag, Delete, Assign buttons

### 21. Lead import validation
- Enhance `CsvImport.tsx` with preview step showing field mapping
- Add duplicate detection (match on phone number)
- Show validation errors before import

### 22. Call recording playback
- `AudioWaveformPlayer.tsx` already exists with waveform visualization
- Ensure it's accessible from Call History rows (already wired up)
- Add download button (already has Download icon)

### 23. Custom fields on leads
- Create `custom_fields` table (id, user_id, field_name, field_type, field_order)
- Create `custom_field_values` table (id, lead_id, field_id, value)
- Add UI in Settings to manage custom fields
- Display custom fields in lead detail sidebar

### 24. Report scheduling
- Create `scheduled_reports` table (id, user_id, frequency, report_type, email, next_run_at)
- Edge function `send-scheduled-report` to generate and email weekly reports
- UI in Reports page to configure schedule

---

## Batch 6: Multi-tenancy & Team (5 items)

### 25. Team member invitation flow
- `team_invitations` table already exists
- Create `/accept-invite/:token` public route
- On visit: validate token, create account or link existing, assign role, redirect to dashboard

### 26. Sub-account data isolation verification
- Audit all queries to ensure `sub_account_id` filtering is applied when active
- Add RLS policies that enforce sub-account isolation where missing

### 27. Role-based nav visibility
- Already implemented: `AppSidebar` conditionally shows admin nav based on `isAdmin`
- Extend: hide "Call Scripts" from non-admin sidebar (currently in coreOps, accessible to all)
- Move admin-only items out of `coreOps`

### 28. Activity audit trail
- `audit_logs` table already exists
- Create `useAuditLog` hook that inserts entries on key actions (lead create/update/delete, call initiate, settings change)
- Wire into `useLeads`, Settings, and TeamMembers

### 29. User profile settings
- Settings page already has profile tab with name editing
- Add avatar upload using `recordings` bucket or new `avatars` bucket
- Add timezone selector (store in profiles table, add `timezone` column)

---

## Batch 7: Launch (1 item)

### 30. Custom domain & SEO meta
- `index.html` already has OG tags configured
- Add `public/robots.txt` content (already exists as file)
- Add `public/sitemap.xml` for the public booking page
- Ensure `og:title`, `og:description`, `og:image` are properly set (already done)
- Custom domain: instruct user to configure in Lovable project settings

---

## Implementation Order

Given the scope, I recommend implementing in this order:
1. **Batch 1** (Security) — highest priority for production
2. **Batch 2** (Data reliability) — prevents crashes at scale
3. **Batch 4** (Notifications/Realtime) — high user-value
4. **Batch 3** (UX/Mobile) — polish
5. **Batch 5** (Advanced features) — power user features
6. **Batch 6** (Multi-tenancy) — team features
7. **Batch 7** (Launch) — final prep

Each batch is roughly 1-2 implementation rounds. Shall I start with Batch 1 (Security & Auth)?

