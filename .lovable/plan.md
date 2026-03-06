

## Remaining White-Label Items (8 of 30)

Based on the implementation so far, these items have **not** been done:

### Doable Now
| # | Item | Effort |
|---|------|--------|
| 7 | **PWA manifest** — dynamic `manifest.json` with brand name/icons for installable app | Medium |
| 11 | **Custom font family** — add font_family field to branding settings, inject via CSS | Small |
| 12 | **Sidebar background tint** — optional brand-tinted sidebar background from settings | Small |
| 13 | **Login page background** — configurable gradient/background on auth page | Small |
| 15 | **Custom terms/privacy links** — add URL fields to branding settings, display in footer | Small |
| 18 | **Custom help/docs URL** — add docs_url field, use in help links | Small |

### Require External Infrastructure (deferred)
| # | Item | Why Deferred |
|---|------|-------------|
| 19-20 | **Custom domain routing & per-domain branding** | Needs DNS verification logic + Lovable custom domain setup |
| 21 | **Branded email sender domain** | Needs external email provider (SendGrid/SES) domain verification |

### Implementation Plan for the 6 Doable Items

**1. Add new branding fields to `WhiteLabelSettings.tsx`:**
- `font_family` (dropdown: Inter, Poppins, Roboto, System)
- `terms_url`, `privacy_url`, `docs_url` (URL inputs)
- `sidebar_tint` (boolean toggle)
- `login_bg_color` (hex color picker, like accent)

**2. Update `useBranding.tsx`:**
- Read new fields from sub-account settings
- Inject `--font-sans` CSS variable when custom font set
- Inject `--sidebar-bg-tint` variable when enabled
- Load Google Font dynamically via `<link>` tag if non-system font

**3. Update `Auth.tsx`:**
- Apply `login_bg_color` as page background gradient when set

**4. Add footer component with terms/privacy/support links:**
- Small `BrandedFooter` component used in sidebar bottom and auth page

**5. PWA manifest:**
- Create `/public/manifest.json` with defaults
- Add `useEffect` in branding provider to dynamically update `<link rel="manifest">` href via a blob URL with brand name/icon

**6. Update validation schema** in `WhiteLabelSettings` to cover new URL fields

All changes touch 3-4 files with no database migrations needed (settings are stored in the existing JSON column).

