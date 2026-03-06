import { createContext, useContext, useEffect, useMemo, ReactNode } from "react";
import { useSubAccount } from "@/hooks/useSubAccount";
import logoDarkDefault from "@/assets/logo-dark.png";

interface BrandingContextValue {
  brandName: string;
  logoUrl: string;
  accentColor: string | null;
  supportEmail: string | null;
}

const defaults: BrandingContextValue = {
  brandName: "Black Box Agent",
  logoUrl: logoDarkDefault,
  accentColor: null,
  supportEmail: null,
};

const STORAGE_KEY = "whitelabel_branding";

const BrandingContext = createContext<BrandingContextValue>(defaults);

/** Convert hex color to HSL string (space-separated) for CSS variables */
export function hexToHsl(hex: string): string | null {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!result) return null;
  let r = parseInt(result[1], 16) / 255;
  let g = parseInt(result[2], 16) / 255;
  let b = parseInt(result[3], 16) / 255;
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

/** Parse HSL string "H S% L%" into components */
function parseHsl(hsl: string): { h: number; s: number; l: number } | null {
  const m = hsl.match(/(\d+)\s+(\d+)%\s+(\d+)%/);
  if (!m) return null;
  return { h: parseInt(m[1]), s: parseInt(m[2]), l: parseInt(m[3]) };
}

export function BrandingProvider({ children }: { children: ReactNode }) {
  const { activeSubAccount } = useSubAccount();

  const value = useMemo<BrandingContextValue>(() => {
    const s = activeSubAccount?.settings as Record<string, any> | null;
    if (!s) return defaults;
    return {
      brandName: s.brand_name || defaults.brandName,
      logoUrl: s.logo_url || defaults.logoUrl,
      accentColor: s.accent_color || null,
      supportEmail: s.support_email || null,
    };
  }, [activeSubAccount]);

  // Persist branding to localStorage for the auth page
  useEffect(() => {
    if (value.brandName !== defaults.brandName || value.logoUrl !== defaults.logoUrl || value.accentColor) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        brandName: value.brandName,
        logoUrl: value.logoUrl,
        accentColor: value.accentColor,
        supportEmail: value.supportEmail,
      }));
    }
  }, [value]);

  // Inject accent color as CSS custom properties (primary, ring, sidebar-primary)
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

        // Dark-mode variant: lighter version for dark backgrounds
        if (parsed) {
          const darkL = Math.min(parsed.l + 15, 80);
          const darkHsl = `${parsed.h} ${parsed.s}% ${darkL}%`;
          root.style.setProperty("--primary-dark", darkHsl);
        }
      }
    } else {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--primary-foreground");
      root.style.removeProperty("--ring");
      root.style.removeProperty("--sidebar-primary");
      root.style.removeProperty("--sidebar-primary-foreground");
      root.style.removeProperty("--primary-dark");
    }
    return () => {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--primary-foreground");
      root.style.removeProperty("--ring");
      root.style.removeProperty("--sidebar-primary");
      root.style.removeProperty("--sidebar-primary-foreground");
      root.style.removeProperty("--primary-dark");
    };
  }, [value.accentColor]);

  // Dynamic favicon injection
  useEffect(() => {
    if (value.logoUrl && value.logoUrl !== defaults.logoUrl) {
      let link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        document.head.appendChild(link);
      }
      link.href = value.logoUrl;
      link.type = "image/png";
    } else {
      // Restore default favicon
      const link = document.querySelector("link[rel~='icon']") as HTMLLinkElement | null;
      if (link) link.href = "/favicon.ico";
    }
  }, [value.logoUrl]);

  // Dynamic meta tags (title, OG)
  useEffect(() => {
    const name = value.brandName;
    // Update OG meta tags
    const ogTitle = document.querySelector('meta[property="og:title"]');
    if (ogTitle) ogTitle.setAttribute("content", `${name} — AI Outbound Call Center`);
    const twitterTitle = document.querySelector('meta[name="twitter:title"]');
    if (twitterTitle) twitterTitle.setAttribute("content", `${name} — AI Outbound Call Center`);
    const ogDesc = document.querySelector('meta[property="og:description"]');
    if (ogDesc) ogDesc.setAttribute("content", `Automate calls, manage leads, and scale your sales with ${name}.`);
    const twitterDesc = document.querySelector('meta[name="twitter:description"]');
    if (twitterDesc) twitterDesc.setAttribute("content", `Automate calls, manage leads, and scale your sales with ${name}.`);
    // JSON-LD
    const jsonLd = document.querySelector('script[type="application/ld+json"]');
    if (jsonLd) {
      try {
        const data = JSON.parse(jsonLd.textContent || "{}");
        data.name = name;
        data.description = `${name} — AI-powered outbound call center platform.`;
        jsonLd.textContent = JSON.stringify(data);
      } catch {}
    }
  }, [value.brandName]);

  return (
    <BrandingContext.Provider value={value}>
      {children}
    </BrandingContext.Provider>
  );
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
