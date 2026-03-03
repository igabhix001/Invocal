

## Recommendation: Keep Everything in the Retell AI Dashboard

Given your app structure, the Retell AI Dashboard (`/retell`) should be the **single hub** for all Retell-related features. Here's why and how:

### Current Layout

Your sidebar already separates concerns well:
- **Core Ops** -- Contacts, Call History, Campaigns (your data)
- **Communication & AI** -- where Retell AI lives (the tooling)

The Retell AI page is the right place because it's the **control center for the AI voice agent itself**, not for viewing contact data (that's Contacts/Call History).

### What belongs in Retell AI Dashboard (all as tabs)

| Tab | Purpose |
|-----|---------|
| **Overview** | Stats, charts, call volume trends, intent/sentiment analytics (already exists, enhance with charts) |
| **Web Call** | Browser-based calling using the `retell-web-call` edge function + Retell SDK (already installed) |
| **Live Call** | Outbound PSTN dialing (already exists) |
| **Call Log** | Retell-specific call log with transcripts and audio player (already exists, enhance inline) |
| **Agents** | Multi-agent management -- list, create, configure different AI agents for different use cases |
| **Configuration** | API keys, phone numbers, webhook setup, voice/language settings (already exists, expand) |

### What stays elsewhere

- **Call History page** -- all calls regardless of source, already has contact context
- **Contacts page** -- already pulls in last call intent/sentiment from calls table
- **Campaigns page** -- batch dialing config stays there, but can reference Retell agents

### Implementation Plan

1. **Add Web Call tab** -- integrate `retell-client-js-sdk` (already in dependencies) with the `retell-web-call` edge function to enable browser-based calls with live transcript display
2. **Add call volume chart to Overview** -- group calls by day/week using recharts (already installed) to show trends
3. **Enhance Call Log tab** -- add inline audio player and expandable transcript rows with speaker labels
4. **Add Agents tab** -- CRUD interface for managing multiple Retell agent configurations (store in `app_settings` or a new `retell_agents` table)
5. **Expand Configuration tab** -- add webhook URL display, voice selection dropdown, call disposition options, and auto-tagging rules

### Database Changes

- New `retell_agents` table for multi-agent support (id, name, agent_id, description, is_default, voice, language, user_id)
- No changes needed for existing tables -- calls table already captures all needed fields

This keeps the Retell AI Dashboard self-contained as the "engine room" while Contacts and Call History remain the user-facing data views.

