

## Phase 3: Enhanced Call Analytics

Upgrade the existing Analytics page (`src/pages/Analytics.tsx`) with four new visualization sections. No database changes needed -- all data is already in the `calls` table (`direction`, `duration_seconds`, `created_at`, `agent_name`, `sentiment_score`, `call_quality_score`, `detected_intent`).

### New Sections to Add

**1. Inbound vs Outbound Trends (Stacked Bar Chart)**
- Group calls by day (last 30 days)
- Two stacked bars per day: inbound count, outbound count
- Summary KPIs: total inbound, total outbound, inbound answer rate

**2. Call Volume Heatmap (Hour × Day-of-Week Grid)**
- 7 rows (Mon-Sun) × 24 columns (hours)
- Cell color intensity = call count in that slot
- Tooltip shows exact count
- Built with a CSS grid of colored `div` cells (no extra library needed)

**3. Average Handle Time (AHT) Trend**
- Line chart showing daily average `duration_seconds` over last 30 days
- Split by direction (inbound AHT vs outbound AHT)
- KPI cards: overall AHT, inbound AHT, outbound AHT, longest call

**4. Agent Performance Comparison (Table + Bar)**
- Group calls by `agent_name`
- Per agent: total calls, avg duration, avg sentiment, avg quality score, inbound/outbound split
- Horizontal bar chart for call volume per agent
- Sortable table view below

### Implementation

**Files to edit:**
| File | Change |
|------|--------|
| `src/pages/Analytics.tsx` | Major expansion: add 4 new chart sections after existing content, fetch `direction` + `agent_name` fields, use `useMemo` for all computed data |

No new pages, routes, or DB migrations required. Everything uses existing `calls` table columns and the recharts library already installed.

### Technical Approach
- Expand the existing `supabase.from("calls").select("*")` query (already fetches all fields)
- Add `useMemo` blocks for: `directionTrend`, `heatmapData`, `ahtTrend`, `agentPerformance`
- Heatmap: render a 24×7 grid using Tailwind's `grid-cols-24` (custom) with `bg-primary` at varying opacities
- All charts use `recharts` components already imported (`BarChart`, `LineChart`, `ResponsiveContainer`, etc.)
- Add a date range filter (7d / 14d / 30d / All) at the top for all new sections

