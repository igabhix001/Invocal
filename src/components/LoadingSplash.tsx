import { getCachedBranding } from "@/hooks/useBranding";
import logoDarkDefault from "@/assets/logo-dark.png";

/** Full-page loading splash with brand logo (works before auth) */
export function LoadingSplash() {
  const cached = getCachedBranding();
  const logo = cached?.logoUrl || logoDarkDefault;
  const name = cached?.brandName || "Black Box Agent";

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
      <img src={logo} alt={name} className="h-14 rounded-lg animate-pulse" />
      <div className="h-1.5 w-24 rounded-full bg-muted overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-primary animate-[loading_1s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}
