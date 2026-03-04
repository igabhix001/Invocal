

## Sidebar Navigation Audit for Call Center

### Current State

Five navigation sections exist: **Core Operations**, **Contact Management**, **Communication & AI**, **Reporting**, and **Administration** (plus Agency for agency owners).

### Issues Found

**1. Reorganization needed — items in wrong sections:**
- "Call Scripts" is under Administration but is a daily-use tool for agents — move to **Core Operations**
- "Voicemail Drops" is core ops but is really a tool/config — fine where it is for a call center
- "Training" under Communication & AI is misplaced — move to **Administration**
- "Settings" under Reporting doesn't belong — move to **Administration**

**2. Redundant / confusing items:**
- "AI Agents" and "Retell AI" are separate items but Retell IS the AI agent platform. Consolidate into one entry: **"AI Voice Agent"** pointing to `/retell` (which already has an Agents tab). Remove the standalone `/ai-agents` page or merge its content into the Retell dashboard.
- "Workflows" and "Triggers" overlap conceptually for a call center — keep both but group them together clearly

**3. Missing items for a call center:**
- No **"Recordings"** link — recordings are buried in Call History detail dialog. Consider adding a dedicated nav item or it's fine if the Call History waveform player is sufficient.
- "Call Scripts" is admin-only but agents need access — move out of admin section

**4. Section label rename:**
- "Contact Management" → rename to **"Lead Management"** (matches the features: Lists, Tags, DNC, Lead Scoring)

### Proposed New Navigation Structure

```text
CORE OPERATIONS
  Dashboard
  Contacts
  Campaigns
  Call History
  Call Queue
  Active Calls
  Call Scripts        ← moved from Admin
  Voicemail Drops

LEAD MANAGEMENT      ← renamed from "Contact Management"
  Lists
  Tags
  DNC List
  Lead Scoring

COMMUNICATION & AI
  SMS / Texting
  Email Templates
  Calendar
  Follow-Ups
  AI Voice Agent      ← consolidated (was "AI Agents" + "Retell AI")
  Workflows
  Triggers

REPORTING
  Analytics
  Reports
  Leaderboard
  Conversions

ADMINISTRATION       ← admin-only
  Admin
  Team Members
  Roles & Permissions
  Training            ← moved from Communication & AI
  Integrations
  Billing
  Settings            ← moved from Reporting
  Audit Log
```

### Implementation Steps

1. **Update `AppSidebar.tsx`**: Reorganize the nav arrays per the structure above — move items between sections, rename "Contact Management" label, consolidate AI Agents + Retell AI into one "AI Voice Agent" entry pointing to `/retell`.
2. **Remove `/ai-agents` route from `App.tsx`** or redirect it to `/retell` — the Retell dashboard Agents tab already covers agent management.
3. **Optionally delete `src/pages/AiAgents.tsx`** if its content is fully covered by the Retell dashboard's Agents tab (need to verify first and merge any unique content).

