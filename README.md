# INVOCAL — Multi-Tenant White-Label AI Voice & Telecalling Platform

INVOCAL is a multi-tenant, white-label AI voice automation and outbound/inbound telecalling SaaS built with React, TypeScript, Tailwind CSS, shadcn/ui, Supabase, and Retell AI.

## Architecture & Role Hierarchy

INVOCAL uses a single shared Supabase Auth system with tenant-aware routing and three strictly isolated tiers:

1. **Super Admin (`super_admin` / `admin`)** — Platform owner (`/admin*`)
   - Creates, suspends, soft-deletes (30-day retention), and restores agencies.
   - Invites Agency Owners via single-use, 72-hour expiring SHA-256 hashed invitation links.
   - Manages platform call scripts, global integrations, roles, and immutable platform audit trails (`admin_audit_trail`).
2. **Agency Owner (`agency_owner`)** — White-label reseller (`/agency*`)
   - Manages client/team sub-accounts (`/agency/accounts`), lifecycle controls (suspend or soft-delete with data reassignment), and aggregate analytics.
   - Configures white-label branding (brand name, subdomain, custom domain, primary/secondary colors, favicon, support email) and encrypted agency-level Retell AI credentials (`pgcrypto`).
   - Platform billing is scoped to the agency level; Retell AI usage remains direct between the agency and Retell.
3. **Operator (`operator` / sub-account member)** — Workspace operator (`/`, `/dashboard`, `/campaigns`, etc.)
   - Operates strictly inside their assigned sub-account(s): leads/CRM, power/sequential auto-dialing, Retell AI voice calls, call queue, SMS/email sequences, workflows/triggers, and calendar bookings.

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite 5, React Router, TanStack Query, Tailwind CSS, shadcn/ui, Recharts
- **Backend / Database:** Supabase (PostgreSQL with Row-Level Security, `pgcrypto`, `pg_cron` retry queues, Auth, Storage)
- **Serverless:** Supabase Edge Functions (Deno) for Retell AI orchestration, webhooks, invitations, white-label branding resolution, workflows, email, SMS, and Stripe checkout
- **Voice AI:** Retell AI (`retell-client-js-sdk` + REST API v2)

## Local Development

### Prerequisites

- Node.js 18+ and npm
- Supabase CLI (for database migrations and Edge Functions)

### Setup

1. Clone the repository and install dependencies:
   ```sh
   npm install
   ```

2. Create a `.env` file from the template:
   ```sh
   cp .env.example .env
   ```
   Fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (never commit `.env`).

3. Start the frontend dev server:
   ```sh
   npm run dev
   ```

4. Apply Supabase migrations & configure Edge Function secrets:
   ```sh
   supabase db push
   supabase secrets set RETELL_API_KEY=... RESEND_API_KEY=... RETELL_WEBHOOK_SECRET=...
   ```

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server (`localhost:8080`) |
| `npm run build` | Build production bundle into `dist/` |
| `npm run preview` | Preview production build locally |
| `npm test` | Run Vitest unit & isolation test suite |
| `npm run lint` | Run ESLint across the repository |
| `npx tsc --noEmit` | Run TypeScript type checking |

## Key Directories

- `src/pages/` — Super Admin (`/admin*`), Agency (`/agency*`), Workspace (`/`, `/dashboard`, `/campaigns`, etc.), Auth & Invites (`/auth`, `/accept-invite`)
- `src/components/` — Route guards (`AdminRoute`, `AgencyRoute`), layout shells (`DashboardShell`, `DashboardLayout`, `AppSidebar`), CRM/Retell UI
- `src/hooks/` — `useAuth`, `useRole`, `useAdmin`, `useSubAccount`, `useBranding`, `useLeads`, `useAutoDialer`
- `src/lib/` — Domain tenant resolution (`tenantResolver.ts`), phone normalization (`phone.ts`)
- `supabase/migrations/` — PostgreSQL schema, `pgcrypto` encryption RPCs, RLS isolation policies, and audit trails
- `supabase/functions/` — Deno Edge Functions for Retell calling/webhooks, secure invitations, branding resolution, campaign execution, and Stripe checkout
