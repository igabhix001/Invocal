

## Plan: Phase 8 — Full Production Hardening (30 Items)

### ✅ Batch 1: Security & Auth (COMPLETE)
1. ✅ Email verification enforcement — auto-confirm disabled, verification UI added
2. ✅ Password strength requirements — Zod validation: 8+ chars, uppercase, number, special char
3. ✅ Session timeout — 30min inactivity auto-logout via useSessionTimeout hook
4. ✅ RLS audit — active_calls fixed (RESTRICTIVE → PERMISSIVE), all tables verified
5. ✅ Rate limiting — rate_limit_log table + shared helper, applied to 4 critical edge functions

### ✅ Batch 2: Data & Reliability (COMPLETE)
6. ✅ Pagination — CallHistory already uses .range() in 1000-row server chunks + client PAGE_SIZE=100
7. ✅ Retell history sync — button added to both CallHistory and Retell Overview tab
8. ✅ Database indexes — added on leads(user_id,created_at), leads(phone), calls(lead_id,created_at), calls(retell_call_id), calls(created_at), audit_logs(user_id,created_at)
9. ✅ Error boundary — ErrorBoundary.tsx wrapping entire App
10. ✅ Offline/network error handling — OfflineBanner component, QueryClient retry with exponential backoff, global mutation error toasts

### Batch 3–7: Remaining items pending
