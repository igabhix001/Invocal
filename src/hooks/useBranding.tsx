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
function hexToHsl(hex: string): string | null {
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

  // Inject accent color as CSS custom property
  useEffect(() => {
    const root = document.documentElement;
    if (value.accentColor) {
      const hsl = hexToHsl(value.accentColor);
      if (hsl) {
        root.style.setProperty("--primary", hsl);
        root.style.setProperty("--primary-foreground", "0 0% 100%");
      }
    } else {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--primary-foreground");
    }
    return () => {
      root.style.removeProperty("--primary");
      root.style.removeProperty("--primary-foreground");
    };
  }, [value.accentColor]);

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
