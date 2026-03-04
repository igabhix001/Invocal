

## Dashboard Audit — What's Missing

The current dashboard has 4 KPI cards, a 7-day call volume bar chart, a lead status pie chart, and a recent activity list. For a call center command center, several key widgets are missing:

### Currently Missing

1. **Active Calls Counter** — No real-time view of how many calls are live right now (data exists in `active_calls` table)
2. **Today's Call Disposition Breakdown** — No breakdown of Answered/No Answer/Busy/Voicemail from `calls.disposition`
3. **Call Sentiment Trend** — `calls.sentiment_score` exists but isn't visualized on the dashboard
4. **Today's Follow-Ups** — No widget showing upcoming follow-ups from `leads.follow_up` or `calendar_events`
5. **Campaign Performance Summary** — No at-a-glance view of active campaigns and their progress from `campaigns` + `campaign_leads`
6. **Quick Actions Panel** — No shortcut buttons for common tasks (Start Dialer, Import Contacts, New Campaign, etc.)
7. **Answered vs Missed Rate** — Key call center metric not shown; derivable from `calls.call_status`

### Proposed Changes to `src/pages/Dashboard.tsx`

**Expand KPI row from 4 to 6 cards:**
- Add "Live Calls" (query `active_calls` where status = 'in-progress')
- Add "Answered Rate" (calls with disposition indicating answer vs total today)

**Add new widget row (2 columns):**
- **Call Disposition Breakdown** — horizontal bar or donut chart of today's dispositions from `calls.disposition`
- **Sentiment Trend** — line chart of average `sentiment_score` over last 7 days

**Add second new row (2 columns):**
- **Today's Follow-Ups** — list of leads with `follow_up` date matching today, with click-to-navigate
- **Campaign Performance** — table showing active campaigns with leads called/total and conversion count

**Add Quick Actions bar** at the top or bottom:
- Buttons: "Start Dialer" → `/call-queue`, "Import Contacts" → `/contacts`, "New Campaign" → `/campaigns`, "View Reports" → `/reports`

### Data Queries to Add
- `active_calls` table query (count where status = 'in-progress')
- `calendar_events` query (today's events)
- `campaigns` + `campaign_leads` query (active campaigns with progress)
- Reuse existing `calls` data for disposition/sentiment calculations

No database changes needed — all data already exists in current tables.

