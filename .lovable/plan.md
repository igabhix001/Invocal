

## Plan: Enhanced Campaign Creation + Campaign Detail View with Call Queue

### Summary
Upgrade the campaign creation/edit form with scheduling, agent selection, contact list selection, and daily call limits. Replace the standalone Call Queue page with an inline queue view inside each campaign. Clicking a campaign row navigates to a campaign detail page showing settings and its call queue.

---

### 1. Database Migration — Add columns to `campaigns` table

Add new columns to store campaign configuration:

```sql
ALTER TABLE campaigns
  ADD COLUMN list_id uuid REFERENCES contact_lists(id) ON DELETE SET NULL,
  ADD COLUMN script_id uuid REFERENCES call_scripts(id) ON DELETE SET NULL,
  ADD COLUMN schedule_days text[] DEFAULT '{Mon,Tue,Wed,Thu,Fri}',
  ADD COLUMN schedule_start_time time DEFAULT '09:00',
  ADD COLUMN schedule_end_time time DEFAULT '17:00',
  ADD COLUMN daily_call_limit integer DEFAULT 50;
```

These store which contact list to pull leads from, which AI agent/script to use, which days and hours to run, and how many calls per day.

---

### 2. Enhanced Campaign Create/Edit Dialog

Update the dialog in `Campaigns.tsx` to include:

- **Contact List selector** — dropdown populated from `contact_lists` table
- **AI Agent selector** — dropdown populated from `call_scripts` table
- **Schedule days** — multi-select checkboxes for Mon-Sun
- **Time window** — two time inputs (start/end, e.g. 09:00 - 17:00)
- **Daily call limit** — number input (e.g. 50)

The save mutation will persist all new fields alongside name/status.

---

### 3. Campaign Detail Page

Create `src/pages/CampaignDetail.tsx`:

- Route: `/campaigns/:id`
- Top section: campaign name, status badge, settings summary (list, agent, schedule, daily limit)
- Edit button opens the same enhanced dialog
- **Call Queue section**: table of leads from the linked contact list that are "Waiting to be called", showing name, phone, status, consent
- Start/Stop calling button at the top of the queue
- Progress bar showing called vs total

Clicking a campaign row in the campaigns list navigates to this detail page instead of doing nothing.

---

### 4. Auto-populate campaign_leads from contact list

When a campaign is created or its `list_id` is changed, automatically sync leads:
- Query `list_members` for the selected `list_id` to get lead IDs
- Insert matching rows into `campaign_leads` (campaign_id + lead_id)
- This happens client-side on save (upsert pattern, skip duplicates)

---

### 5. Remove standalone Call Queue page

- Remove `/call-queue` route from `App.tsx`
- Remove "Call Queue" from sidebar in `AppSidebar.tsx`
- Keep `CallQueue.tsx` file but it's no longer routed (or delete it)

The call queue is now accessed by clicking into a specific campaign.

---

### 6. Call pacing logic

When "Start Calling" is clicked on a campaign detail page, the system:
1. Reads `daily_call_limit` and `schedule_start_time` / `schedule_end_time`
2. Calculates interval: `(end - start) / daily_call_limit` minutes between calls
3. Spaces calls accordingly using the existing `sleep()` pattern
4. Checks current time is within the schedule window before each call; pauses if outside

---

### Files changed

| File | Change |
|---|---|
| **DB migration** | Add 6 columns to `campaigns` |
| `src/pages/Campaigns.tsx` | Enhanced create/edit dialog with new fields; campaign rows link to `/campaigns/:id` |
| `src/pages/CampaignDetail.tsx` | **New file** — detail view with settings + inline call queue + calling logic |
| `src/App.tsx` | Add `/campaigns/:id` route; remove `/call-queue` route |
| `src/components/AppSidebar.tsx` | Remove "Call Queue" nav item |

