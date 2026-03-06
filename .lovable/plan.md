

## White-Label Gap Analysis & Implementation Plan

### What exists today
- **WhiteLabelSettings UI** collects brand_name, accent_color, logo_url, support_email, custom_domain and saves to `sub_accounts.settings` JSON
- None of these saved values are consumed anywhere in the frontend

### What's missing (4 items)

**1. Branding context provider (`useBranding` hook)**
Create a hook/context that reads the active sub-account's branding settings and exposes them app-wide: `brandName`, `accentColor`, `logoUrl`, `supportEmail`. Falls back to defaults ("Black Box Agent", logo-dark.png, etc.) when no sub-account or no settings exist.

**2. Dynamic logo in sidebar**
In `AppSidebar.tsx`, replace the hardcoded `logo-dark.png` import with the `logoUrl` from branding context. If `logoUrl` is set, use it; otherwise fall back to the default asset.

**3. Accent color CSS injection**
In the branding provider (or a top-level component), inject CSS custom properties onto `:root` when `accentColor` is set — override `--primary` HSL values dynamically so buttons, links, and active states all reflect the sub-account's chosen color.

**4. Dynamic document title**
Update `useDocumentTitle.ts` to pull `brandName` from the branding context instead of the hardcoded `"Black Box Agent"` constant. Also update the `<title>` in `index.html`'s fallback.

**5. Branded auth page**
Update `Auth.tsx` to show the branding logo and brand name instead of the default Bot icon and "AI Voice Agent" text. This requires reading branding from the URL or a public lookup (since the user isn't authenticated yet) — simplest approach: use the default branding on the auth page and only apply sub-account branding post-login.

### Implementation order
1. Create `src/hooks/useBranding.tsx` — context provider reading from `useSubAccount().activeSubAccount.settings`
2. Wrap app with `BrandingProvider` in `App.tsx`
3. Update `AppSidebar.tsx` — dynamic logo
4. Update `useDocumentTitle.ts` — dynamic app name
5. Add CSS variable injection for accent color in branding provider
6. Update `Auth.tsx` — show logo/brand name post-login fallback

### Files to create/edit
- **New**: `src/hooks/useBranding.tsx`
- **Edit**: `src/App.tsx` (wrap with provider)
- **Edit**: `src/components/AppSidebar.tsx` (dynamic logo)
- **Edit**: `src/hooks/useDocumentTitle.ts` (dynamic brand name)
- **Edit**: `src/pages/Auth.tsx` (optional branded login)

