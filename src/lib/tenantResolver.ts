export interface ResolvedTenant {
  agencyId: string | null;
  brandName: string;
  logoUrl: string | null;
  faviconUrl: string | null;
  primaryColor: string | null;
  secondaryColor: string | null;
  supportEmail: string | null;
  loginBgColor?: string | null;
  fontFamily?: string | null;
}

let cachedTenant: ResolvedTenant | null = null;
let cachedKey = "";

export function resetTenantResolverCache(): void {
  cachedTenant = null;
  cachedKey = "";
}

export function getEdgeFunctionBaseUrl(): string {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  if (url) return `${url.replace(/\/$/, "")}/functions/v1`;
  const projectId = import.meta.env.VITE_SUPABASE_PROJECT_ID as string | undefined;
  if (projectId) return `https://${projectId}.supabase.co/functions/v1`;
  return "";
}

export async function resolveTenantFromDomain(accountIdParam?: string | null): Promise<ResolvedTenant | null> {
  const hostname = window.location.hostname.toLowerCase();
  const cacheKey = `${hostname}::${accountIdParam || ""}`;
  if (cachedTenant && cachedKey === cacheKey) return cachedTenant;

  const baseUrl = getEdgeFunctionBaseUrl();
  if (!baseUrl) return null;

  const isLocalOrDefault =
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname.endsWith(".vercel.app") ||
    hostname.endsWith(".lovable.app") ||
    hostname === "invocal.app" ||
    hostname === "ourplatform.com";

  if (!accountIdParam && isLocalOrDefault) {
    return null;
  }

  try {
    const query = accountIdParam
      ? `account_id=${encodeURIComponent(accountIdParam)}`
      : `hostname=${encodeURIComponent(hostname)}`;

    const res = await fetch(`${baseUrl}/get-branding?${query}`);
    if (!res.ok) return null;

    const data = await res.json();
    if (!data || data.error) return null;

    cachedTenant = {
      agencyId: data.agency_id || null,
      brandName: data.brand_name || "INVOCAL",
      logoUrl: data.logo_url || null,
      faviconUrl: data.favicon_url || null,
      primaryColor: data.accent_color || null,
      secondaryColor: data.secondary_color || null,
      supportEmail: data.support_email || null,
      loginBgColor: data.login_bg_color || null,
      fontFamily: data.font_family || null,
    };
    cachedKey = cacheKey;

    if (cachedTenant.primaryColor) {
      document.documentElement.style.setProperty("--primary-agency-color", cachedTenant.primaryColor);
    }

    return cachedTenant;
  } catch (e) {
    console.error("Failed to resolve tenant from domain:", e);
    return null;
  }
}
