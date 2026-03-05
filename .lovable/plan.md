

## Plan: Phase 8 — Full Production Hardening (30 Items)

### ✅ Batch 1: Security & Auth (COMPLETE)
1. ✅ Email verification enforcement — auto-confirm disabled, verification UI added
2. ✅ Password strength requirements — Zod validation: 8+ chars, uppercase, number, special char
3. ✅ Session timeout — 30min inactivity auto-logout via useSessionTimeout hook
4. ✅ RLS audit — active_calls fixed (RESTRICTIVE → PERMISSIVE), all tables verified
5. ✅ Rate limiting — rate_limit_log table + shared helper, applied to retell-call, send-sms, send-email, ai-assistant

### Batch 2: Data & Reliability (NEXT)
6. Pagination on leads/calls tables
7. Retell history sync button
8. ✅ Database indexes — added on leads, calls, audit_logs
9. ✅ Error boundary — ErrorBoundary.tsx wrapping App
10. Offline/network error handling

### Batch 3–7: Remaining items pending
