import { createContext, useContext, useEffect, useMemo, useState, ReactNode } from "react";
import { useSubAccount } from "@/hooks/useSubAccount";
import { resolveTenantFromDomain, type ResolvedTenant } from "@/lib/tenantResolver";

export interface BrandingContextValue {
  brandName: string;
  logoUrl: string;
  logoDarkUrl: string;
  faviconUrl: string;
  accentColor: string | null;
  secondaryColor: string | null;
  borderRadius: string | null;
  supportEmail: string | null;
  fontFamily: string | null;
  sidebarTint: boolean;
  loginBgColor: string | null;
  termsUrl: string | null;
  privacyUrl: string | null;
  docsUrl: string | null;
}

const defaults: BrandingContextValue = {
  brandName: "INVOCAL",
  logoUrl: "",
  logoDarkUrl: "",
  faviconUrl: "",
  accentColor: null,
  secondaryColor: null,
  borderRadius: null,
  supportEmail: null,
  fontFamily: null,
  sidebarTint: false,
  loginBgColor: null,
  termsUrl: null,
  privacyUrl: null,
  docsUrl: null,
};

const STORAGE_KEY = "whitelabel_branding";
const BrandingContext = createContext<BrandingContextValue>(defaults);

/** Convert hex color to HSL string (space-separated) for CSS variables */
export function hexToHsl(hex: string): string | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  const r = parseInt(result[1], 16) / 255;
  const g = parseInt(result[2], 16) / 255;
  const b = parseInt(result[3], 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)) / 6; break;
      case g: h = ((b - r) / d + 2) / 6; break;
      case b: h = ((r - g) / d + 4) / 6; break;
    }
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

function parseHsl(hsl: string): { h: number; s: number; l: number } | null {
  const m = hsl.match(/(\d+)\s+(\d+)%\s+(\d+)%/);
  if (!m) return null;
  return { h: parseInt(m[1]), s: parseInt(m[2]), l: parseInt(m[3]) };
}

const GOOGLE_FONTS = ["Poppins", "Roboto", "Montserrat", "Raleway", "Open Sans", "Lato"];

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { agency, activeSubAccount } = useSubAccount();
  const [domainTenant, setDomainTenant] = useState<ResolvedTenant | null>(null);

  useEffect(() => {
    resolveTenantFromDomain().then((t) => {
      if (t) setDomainTenant(t);
    });
  }, []);

  const value = useMemo<BrandingContextValue>(() => {
    const s = (activeSubAccount?.settings as Record<string, any> | null) || {};
    const hasCustomAgency = !!agency;
    const hasSubSettings = Object.keys(s).length > 0;

    if (!hasCustomAgency && !hasSubSettings && !domainTenant) {
      return defaults;
    }

    const resolvedLogo = s.logo_url || agency?.logo_url || domainTenant?.logoUrl || defaults.logoUrl;
    return {
      brandName: s.brand_name || agency?.name || domainTenant?.brandName || defaults.brandName,
      logoUrl: resolvedLogo,
      logoDarkUrl: s.logo_dark_url || resolvedLogo || defaults.logoDarkUrl,
      faviconUrl: s.favicon_url || agency?.favicon_url || domainTenant?.faviconUrl || resolvedLogo || defaults.faviconUrl,
      accentColor: s.accent_color || agency?.primary_color || domainTenant?.primaryColor || null,
      secondaryColor: s.secondary_color || agency?.secondary_color || domainTenant?.secondaryColor || null,
      borderRadius: s.border_radius || null,
      supportEmail: s.support_email || agency?.support_email || domainTenant?.supportEmail || null,
      fontFamily: s.font_family || domainTenant?.fontFamily || null,
      sidebarTint: !!s.sidebar_tint,
      loginBgColor: s.login_bg_color || domainTenant?.loginBgColor || null,
      termsUrl: s.terms_url || null,
      privacyUrl: s.privacy_url || null,
      docsUrl: s.docs_url || null,
    };
  }, [agency, activeSubAccount, domainTenant]);

  // Persist branding to localStorage for unauthenticated fallback
  useEffect(() => {
    if (value.brandName !== defaults.brandName || value.logoUrl !== defaults.logoUrl || value.accentColor) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
    }
  }, [value]);

  // Inject accent color as CSS custom properties
  useEffect(() => {
    const root = document.documentElement;
    if (value.accentColor) {
      const hsl = hexToHsl(value.accentColor);
      if (hsl) {
        const parsed = parseHsl(hsl);
        root.style.setProperty("--primary", hsl);
        root.style.setProperty("--primary-foreground", "0 0% 100%");
        root.style.setProperty("--ring", hsl);
        root.style.setProperty("--sidebar-primary", hsl);
        root.style.setProperty("--sidebar-primary-foreground", "0 0% 100%");
        if (parsed) {
          const darkL = Math.min(parsed.l + 15, 80);
          root.style.setProperty("--primary-dark", `${parsed.h} ${parsed.s}% ${darkL}%`);
        }
      }
    } else {
      ["--primary", "--primary-foreground", "--ring", "--sidebar-primary", "--sidebar-primary-foreground", "--primary-dark"].forEach((v) =>
        root.style.removeProperty(v)
      );
    }
    return () => {
      ["--primary", "--primary-foreground", "--ring", "--sidebar-primary", "--sidebar-primary-foreground", "--primary-dark"].forEach((v) =>
        root.style.removeProperty(v)
      );
    };
  }, [value.accentColor]);

  // Inject secondary color
  useEffect(() => {
    const root = document.documentElement;
    if (value.secondaryColor) {
      const hsl = hexToHsl(value.secondaryColor);
      if (hsl) {
        root.style.setProperty("--secondary", hsl);
        root.style.setProperty("--secondary-foreground", "0 0% 100%");
      }
    } else {
      root.style.removeProperty("--secondary");
      root.style.removeProperty("--secondary-foreground");
    }
    return () => {
      root.style.removeProperty("--secondary");
      root.style.removeProperty("--secondary-foreground");
    };
  }, [value.secondaryColor]);

  // Inject border radius
  useEffect(() => {
    const root = document.documentElement;
    if (value.borderRadius) {
      root.style.setProperty("--radius", value.borderRadius);
    } else {
      root.style.removeProperty("--radius");
    }
    return () => {
      root.style.removeProperty("--radius");
    };
  }, [value.borderRadius]);

  // Sidebar tint injection
  useEffect(() => {
    const root = document.documentElement;
    if (value.sidebarTint && value.accentColor) {
      const hsl = hexToHsl(value.accentColor);
      if (hsl) {
        const parsed = parseHsl(hsl);
        if (parsed) {
          root.style.setProperty("--sidebar-background", `${parsed.h} ${Math.round(parsed.s * 0.3)}% 97%`);
          root.style.setProperty("--sidebar-border", `${parsed.h} ${Math.round(parsed.s * 0.2)}% 90%`);
        }
      }
    } else {
      root.style.removeProperty("--sidebar-background");
      root.style.removeProperty("--sidebar-border");
    }
    return () => {
      root.style.removeProperty("--sidebar-background");
      root.style.removeProperty("--sidebar-border");
    };
  }, [value.sidebarTint, value.accentColor]);

  // Custom font injection
  useEffect(() => {
    const root = document.documentElement;
    if (value.fontFamily && value.fontFamily !== "System") {
      root.style.setProperty("--font-sans", `"${value.fontFamily}", ui-sans-serif, system-ui, sans-serif`);
      if (GOOGLE_FONTS.includes(value.fontFamily)) {
        const id = `brand-font-${value.fontFamily.replace(/\s/g, "-")}`;
        if (!document.getElementById(id)) {
          const link = document.createElement("link");
          link.id = id;
          link.rel = "stylesheet";
          link.href = `https://fonts.googleapis.com/css2?family=${value.fontFamily.replace(/\s/g, "+")}:wght@400;500;600;700&display=swap`;
          document.head.appendChild(link);
        }
      }
    } else {
      root.style.removeProperty("--font-sans");
    }
    return () => {
      root.style.removeProperty("--font-sans");
    };
  }, [value.fontFamily]);

  // Dynamic favicon injection (prefer explicit faviconUrl, fallback to logoUrl)
  useEffect(() => {
    const iconHref = value.faviconUrl || value.logoUrl;
    if (iconHref) {
      let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = iconHref;
      link.type = "image/png";
    } else {
      const link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
      if (link) link.href = "/favicon.ico";
    }
  }, [value.faviconUrl, value.logoUrl]);

  // Dynamic meta tags
  useEffect(() => {
    const name = value.brandName;
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", `${name} — AI Outbound Call Center`);
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.setAttribute("content", `${name} — AI Outbound Call Center`);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", `Automate calls, manage leads, and scale your sales with ${name}.`);
    const twitterDesc = document.querySelector('meta[name="twitter:description"]');
    if (twitterDesc) twitterDesc.setAttribute("content", `Automate calls, manage leads, and scale your sales with ${name}.`);
    const jsonLd = document.querySelector('script[type="application/ld+json"]');
    if (jsonLd) {
      try {
        const data = JSON.parse(jsonLd.textContent || "{}");
        data.name = name;
        data.description = `${name} — AI-powered outbound call center platform.`;
        jsonLd.textContent = JSON.stringify(data);
      } catch {
        // ignore JSON-LD parse failure
      }
    }
  }, [value.brandName]);

  // Dynamic PWA manifest
  useEffect(() => {
    const manifest = {
      name: value.brandName,
      short_name: value.brandName,
      start_url: "/",
      display: "standalone",
      background_color: "#09090b",
      theme_color: value.accentColor || "#6366f1",
      icons: value.logoUrl
        ? [
            { src: value.logoUrl, sizes: "192x192", type: "image/png" },
            { src: value.logoUrl, sizes: "512x512", type: "image/png" },
          ]
        : [],
    };
    const blob = new Blob([JSON.stringify(manifest)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    let link = document.querySelector("link[rel='manifest']") as HTMLLinkElement | null;
    if (!link) {
      link = document.createElement("link");
      link.rel = "manifest";
      document.head.appendChild(link);
    }
    link.href = url;
    return () => URL.revokeObjectURL(url);
  }, [value.brandName, value.logoUrl, value.accentColor]);

  return <BrandingContext.Provider value={value}>{children}</BrandingContext.Provider>;
}

export function useBranding() {
  return useContext(BrandingContext);
}

/** Read cached branding from localStorage (for unauthenticated pages) */
export function getCachedBranding(): Partial<BrandingContextValue> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
