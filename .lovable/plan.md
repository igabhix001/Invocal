

## Warm Leads Tab -- What's Not Fully "Turned On"

After reviewing the current implementation and live data, here is what is working vs what is effectively inactive:

### Currently Working
- Lead filtering by **AI Score >= 70** and **Interested = "Yes"** -- these work and are pulling real data (e.g. Nancy Morin with score 85)
- Stats bar, table columns (name, phone, company, status, signals, calls, notes)
- Navigation from sidebar and click-through to lead detail

### Not Yet Producing Data (Appears "Off")

1. **Bookings signal** -- The query checks `calendar_events.is_booking = true` and `booked_by_lead_id`, but the live data shows zero calendar events with bookings. This means the "Has Booking" badge will never appear until a booking is actually created via the booking page or Retell. This is data-dependent, not a code bug.

2. **Live Transfer signal** -- The query checks `audit_logs` for actions containing "warm transfer", but the live data shows zero matching audit log entries. The `retell-transfer` edge function does log transfers, but no transfers have been performed yet. Again data-dependent.

3. **Sentiment scores** -- All calls currently have `sentiment_score: null`. The sentiment column shows "—" for every lead. This would need the AI scoring/analysis step to populate `sentiment_score` on the `calls` table after a call completes.

4. **Recordings** -- All calls have `recording_url: ""` (empty string). The "Has Recording" stat is always 0 and the Play button never appears. Retell would need to provide recording URLs via the webhook for this to populate.

5. **Call disposition** -- All calls have `disposition: null`. The disposition badge under "Last Call" never shows.

6. **Detected intent** -- `detected_intent` is null on all calls. Not displayed in the table currently but is fetched.

### Summary

The Warm Leads page code is fully built. The features that appear "off" are because the underlying data hasn't been populated yet -- no bookings created, no warm transfers performed, no sentiment scores computed, and no recordings stored. These will activate automatically once the corresponding workflows (Retell calls with recordings, AI sentiment analysis, booking flows, warm transfers) produce real data.

### No Code Changes Needed

There are no code changes required to "turn on" these features. They will light up as data flows through the system.

