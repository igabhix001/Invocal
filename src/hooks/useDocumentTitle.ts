import { useEffect } from "react";
import { useBranding } from "@/hooks/useBranding";

/**
 * Sets `document.title` on mount using the active brand name.
 * Restores on unmount.
 * @param title — page-specific title, e.g. "Dashboard"
 */
export function useDocumentTitle(title: string) {
  const { brandName } = useBranding();

  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} | ${brandName}` : brandName;
    return () => {
      document.title = prev;
    };
  }, [title, brandName]);
}
