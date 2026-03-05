

# Full Platform Build-Out: 30 Features

Given the scale, this will be executed in 6 phases. Each phase groups related work to minimize context-switching.

---

## Phase 1: Core Calling Features (8 items)

### 1. Click-to-Call from Contacts Table
- Add a phone icon button in each `LeadsTable` row that invokes `retell-call` edge function directly
- Reuse the softphone's `handleDial` pattern; update `active_calls` and show toast

### 2. Call Recording Playback
- The `AudioWaveformPlayer` component already exists. Wire it into `CallHistory` and `LeadDetail > CallsTab` for any call with a `recording_url`
- Add a play button in the call history row that opens an inline audio player

### 3. Call Disposition Auto-Save
- After a call ends (detected via `active_calls` realtime subscription), auto-open `CallDispositionDialog` (already exists)
- Save the selected disposition to the `calls` table `disposition` column

### 4. Voicemail Drop During Live Call
- Add a "Drop VM" button to the softphone's in-call controls
- On click, show a picker of `voicemail_templates`, then invoke a new edge function `retell-voicemail-drop` that uses Retell's API to play audio and hang up

### 5. Live Call Monitoring (Transcript-based)
- Already partially built in `ActiveCalls.tsx`. Enhance with supervisor controls: link to live transcript polling, add sentiment dot, mute button (already exists)
- No new pages needed

### 6. Auto Dialer UI Page
- Create a dedicated `/auto-dialer` page that wraps `useAutoDialer` hook with a full UI: list selector, mode toggle (sequential/power), progress bar, stats panel, start/stop/pause controls
- Add route and sidebar link

### 7. Power Dialer Mode
- Already implemented in `useAutoDialer.ts` with `power` mode and configurable concurrency. The new Auto Dialer UI page will expose this

### 8. Inbound Call Routing
- Already implemented: `retell-webhook` has ring group routing logic, `RingGroups` page exists. Mark as complete -- verify it works

---

## Phase 2: Lead & CRM Features (6 items)

### 9. Lead Import Validation
- Enhance `CsvImport.tsx`: add duplicate phone detection (query existing leads), phone format validation (E.164), show warnings before import

### 10. Lead Merge
- New dialog accessible from `LeadsTable` bulk actions: select 2+ leads, choose primary, merge fields and reassign calls/SMS/tags to primary, delete duplicates

### 11. Lead Assignment
- Add `assigned_to` column to `leads` table (uuid, nullable, references profiles)
- UI: dropdown in LeadDetail sidebar and bulk action in LeadsTable to assign leads to team members

### 12. Custom Fields on Leads
- Use existing `list_custom_fields` pattern but at global level. New table `lead_custom_fields` + `lead_custom_values`
- UI: "Manage Fields" dialog on the leads table, render custom columns dynamically

### 13. Lead Activity Timeline
- Already partially built in `LeadDetail > ActivityTab`. Enhance to show unified chronological view of calls, SMS, calendar events, and tag changes

### 14. Bulk Actions
- Extend `LeadsTable` checkbox selection: add toolbar with bulk Tag, Delete, Assign, Move to List, Change Status actions

---

## Phase 3: Communication (4 items)

### 15. SMS Sending via Twilio
- New edge function `send-sms` using Twilio credentials (already stored as secrets)
- Wire into `SmsTexting` page and `LeadDetail > SmsTab` with a compose input

### 16. Email Sending from Templates
- New edge function `send-email` using Lovable AI or a transactional provider
- Wire into `EmailTemplates` page: "Send" button per template, lead picker

### 17. Two-Way SMS Inbox
- Enhance `SmsTexting.tsx` into a real-time thread view with conversation selector on left, messages on right
- New edge function `twilio-sms-webhook` for inbound SMS that inserts into `sms_messages`
- Enable realtime on `sms_messages` table

### 18. Scheduled Follow-Up Reminders
- Enhance `FollowUps` page: add reminder datetime picker, store in a new `reminders` table
- Poll or use realtime to show browser notifications when reminder time arrives

---

## Phase 4: Analytics & Reporting (4 items)

### 19. Export Reports to CSV/PDF
- Add export buttons to Analytics page: CSV uses client-side generation, PDF uses browser print/CSS

### 20. Conversion Funnel Visualization
- New recharts funnel chart on Analytics: Lead counts by status progression (New → Contacted → Interested → Converted)

### 21. Cost Tracking Dashboard
- New section on Analytics: aggregate `calls.cost` by agent, campaign, and time period. Show total spend, cost-per-call, cost trends

### 22. Agent Performance Dashboard
- Already built in Phase 3 analytics (`AgentPerformanceChart`). Enhance with talk-time breakdown and outcome rates

---

## Phase 5: Admin & Settings (5 items)

### 23. Team Member Invitations
- New edge function `invite-team-member`: generates invite token, sends email
- New `team_invites` table (email, token, role, status, expires_at)
- UI: modal on TeamMembers page with email + role picker

### 24. Role-Based UI Restrictions
- Extend `useAdmin` hook to check roles. Conditionally hide sidebar items and page content based on user role (admin/moderator/user)

### 25. Billing/Subscription Management
- Stripe integration: new edge functions for checkout, portal, webhook
- New `subscriptions` table. UI on Billing page showing plan, usage, upgrade button

### 26. Webhook Configuration UI
- New `webhook_endpoints` table (url, events[], is_active)
- UI on Integrations page: add/edit/delete webhook URLs, select events to subscribe to

### 27. Notification Preferences
- New `notification_preferences` table (user_id, channel, event, enabled)
- UI on Settings page: toggles per notification type (email, browser, SMS)

---

## Phase 6: AI & Automation (3 items)

### 28. AI Call Summary Generation
- After `call_ended` webhook, invoke Lovable AI (Gemini Flash) to summarize transcript
- Store in `calls` table or `leads.ai_summary`. Show in CallHistory and LeadDetail

### 29. Workflow Builder
- Replace the simple form-based `Workflows.tsx` with a visual step editor
- Each step: type (SMS, Email, Wait, Tag, Assign) + config. Store as JSON in `workflows.steps_json`
- No drag-drop library needed -- use a vertical step list with add/remove/reorder

### 30. Trigger Execution Engine
- New edge function `execute-trigger` called from webhooks (call completed, lead created, etc.)
- Matches active triggers by event, executes the configured action (send SMS, add tag, create follow-up)
- Wire into `retell-webhook` for call events and create a DB trigger for lead inserts

---

## Database Changes Summary

| Migration | Tables |
|-----------|--------|
| Phase 2 | `ALTER TABLE leads ADD assigned_to uuid`; new `lead_custom_fields`, `lead_custom_values` |
| Phase 3 | New `reminders` table; `ALTER PUBLICATION supabase_realtime ADD TABLE sms_messages` |
| Phase 5 | New `team_invites`, `webhook_endpoints`, `notification_preferences`, `subscriptions` |
| Phase 6 | `ALTER TABLE workflows ADD steps_json jsonb` |

## Implementation Order

I recommend starting with **Phase 1** (Core Calling) since you're currently on the Call History page and these features have the most existing infrastructure to build on. Each phase can be implemented in 2-3 messages.

Shall I proceed with Phase 1?

