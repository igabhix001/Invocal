import { getCachedBranding } from "@/hooks/useBranding";

/** Full-page loading splash with brand logo (works before auth) */
export function LoadingSplash() {
  const cached = getCachedBranding();
  const name = cached?.brandName || "INVOCAL";

  return (
    <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4">
      {cached?.logoUrl ? (
        <img src={cached.logoUrl} alt={name} className="h-14 rounded-lg animate-pulse" />
      ) : (
        <div className="animate-pulse">
          <h1 className="text-5xl font-bold bg-gradient-to-r from-blue-600 via-purple-600 to-pink-600 bg-clip-text text-transparent tracking-tight">
            INVOCAL
          </h1>
          <p className="text-sm text-muted-foreground text-center mt-2 font-medium">
            The New Era of Voice Automation
          </p>
        </div>
      )}
      <div className="h-1.5 w-24 rounded-full bg-muted overflow-hidden">
        <div className="h-full w-1/2 rounded-full bg-primary animate-[loading_1s_ease-in-out_infinite]" />
      </div>
    </div>
  );
}
