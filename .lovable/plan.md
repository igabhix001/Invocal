

## Make White-Label Settings Visible for All Users

Currently the White-Label tab and its content are gated behind `isAgencyOwner` — meaning only agency owners with an active sub-account can see it. The plan is to remove that restriction so any authenticated user can access and configure branding.

### Changes

**1. `src/pages/Settings.tsx`**
- Remove the `isAgencyOwner` conditional wrapping the White-Label `TabsTrigger` (so the tab always renders)
- Remove the `isAgencyOwner` conditional wrapping the White-Label `TabsContent`
- Keep `useSubAccount` import (still needed by `WhiteLabelSettings` internally)

**2. `src/components/settings/WhiteLabelSettings.tsx`**
- Currently reads branding from `activeSubAccount?.settings` — if there's no active sub-account, settings will be empty and the save will fail
- Add a fallback: when no sub-account is active, allow saving branding to `profiles` table or a new `user_branding` row, OR show a clear message explaining that branding requires selecting a sub-account
- Simplest approach: remove the agency-owner guard in the UI but keep the sub-account dependency — if no sub-account is selected, show an info card saying "Create or select a sub-account to configure branding" with a link to the Agency Dashboard

This ensures all users see the tab, but the actual branding configuration still requires the sub-account context where settings are stored.

