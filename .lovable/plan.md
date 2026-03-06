

## 30 Remaining White-Label Gaps

### A. Branding Surface Coverage (hardcoded references)
1. **Dynamic favicon** — `/public/favicon.ico` is static; inject a dynamic `<link rel="icon">` from branding `logo_url`
2. **index.html meta tags** — `<title>`, OG tags, Twitter cards, and JSON-LD all hardcode "Black Box Agent"; dynamically update via `useEffect` or SSR-safe approach
3. **BookingPage branding** — public `/book/:userId` page shows no branding; fetch agent's sub-account branding and display logo/name
4. **Email templates branding** — outbound emails via `send-email` edge function have no logo/brand name header/footer
5. **SMS sender name** — `send-sms` edge function doesn't include brand name in message prefix
6. **Notification icon** — browser notifications use `/favicon.ico`; should use dynamic logo
7. **PWA manifest** — no `manifest.json` with dynamic app name/icons for installable PWA
8. **Loading/splash screen** — `PageFallback` spinner shows no logo; should display brand logo during load

### B. Theme & Styling
9. **Secondary/accent color palette** — only `--primary` is overridden; add `--ring`, `--sidebar-primary`, and dark-mode variant overrides
10. **Dark mode accent** — accent color injection doesn't adjust for dark theme (needs lighter/darker variant)
11. **Custom font family** — no ability to set a brand font via settings
12. **Sidebar background color** — sidebar uses fixed colors; should support brand-tinted sidebar option
13. **Login page background** — auth page gradient/background is hardcoded; make it configurable

### C. Content & Copy Customization
14. **Custom support email in UI** — support email is stored but never displayed (footer, help links, error messages)
15. **Custom terms/privacy links** — no fields for custom legal page URLs
16. **Custom onboarding copy** — `OnboardingWizard` has hardcoded welcome text
17. **Custom empty states** — `EmptyState` component text references no brand context
18. **Customizable help/docs URL** — help links point to default docs, not brand-specific

### D. Multi-Tenant Isolation
19. **Custom domain routing** — `custom_domain` field is stored but has no DNS verification or routing logic
20. **Per-domain branding lookup** — auth page should detect branding from the hostname, not just URL params
21. **Branded email sender domain** — emails send from a default domain; no custom sender domain support
22. **Sub-account-scoped favicon upload** — no file upload for favicon, only logo URL field
23. **Logo file upload to storage** — logo_url requires a pre-hosted URL; should support direct upload to file storage

### E. Admin & Preview
24. **Branding live preview** — `WhiteLabelSettings` has no real-time preview of how changes look
25. **Brand reset button** — no way to clear branding back to defaults
26. **Branding validation** — no validation on logo URL format, hex color format, or email format
27. **Branding audit trail** — no log of branding changes (who changed what, when)

### F. Security & Edge Cases
28. **Rate-limit get-branding endpoint** — public edge function has no rate limiting; vulnerable to abuse
29. **Sanitize branding inputs** — logo_url could contain malicious URLs; validate/sanitize before rendering as `<img src>`
30. **Cache branding API response** — edge function hits DB every request; add CDN/cache headers for public branding endpoint

### Recommended Priority Order
**High impact, quick wins (1-8):** Items 1, 2, 8, 9, 10, 14, 24, 26
**Medium (9-20):** Items 3, 4, 5, 6, 7, 23, 25, 27, 28, 29, 30
**Longer-term (21-30):** Items 11, 12, 13, 15, 16, 17, 18, 19, 20, 21, 22

