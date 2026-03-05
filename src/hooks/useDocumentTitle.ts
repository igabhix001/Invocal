import { useEffect } from "react";

const APP_NAME = "Black Box Agent";

/**
 * Sets `document.title` on mount. Restores on unmount.
 * @param title — page-specific title, e.g. "Dashboard"
 */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    const prev = document.title;
    document.title = title ? `${title} | ${APP_NAME}` : APP_NAME;
    return () => {
      document.title = prev;
    };
  }, [title]);
}
